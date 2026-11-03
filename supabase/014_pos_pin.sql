-- PIN de cuentas compartidas. Solo la Edge Function (service_role) puede verificarlo.
begin;
create schema if not exists pos_private;
revoke all on schema pos_private from public, anon, authenticated;
create extension if not exists pgcrypto with schema extensions;

create table if not exists pos_private.credentials (
  rol text primary key check (rol in ('admin', 'inventario', 'ventas')),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  pin_hash text not null,
  failures integer not null default 0,
  blocked_until timestamptz,
  window_start timestamptz not null default now(),
  attempts integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table pos_private.credentials enable row level security;
revoke all on pos_private.credentials from public, anon, authenticated;

create or replace function public.pos_configure_pin(p_role text, p_user_id uuid, p_pin text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_role is null or p_role not in ('admin','inventario','ventas') or p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'Invalid PIN configuration';
  end if;
  if not exists(select 1 from public.profiles where id = p_user_id and rol = p_role and activo) then
    raise exception 'An active profile with the matching role is required';
  end if;
  insert into pos_private.credentials(rol, user_id, pin_hash)
  values(p_role, p_user_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict(rol) do update set user_id = excluded.user_id, pin_hash = excluded.pin_hash,
    failures = 0, blocked_until = null, attempts = 0, window_start = now(), enabled = true, updated_at = now();
end;
$$;

create or replace function public.pos_verify_pin(p_role text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  entry pos_private.credentials%rowtype;
  v_email text;
  v_now timestamptz := clock_timestamp();
begin
  if p_role is null or p_role not in ('admin','inventario','ventas') or p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('ok',false,'code','invalid_credentials');
  end if;
  -- Serialize attempts for each role so simultaneous requests cannot bypass the limit.
  select * into entry from pos_private.credentials where rol = p_role for update;
  if not found or not entry.enabled then
    return jsonb_build_object('ok',false,'code','unavailable');
  end if;
  if entry.blocked_until > v_now then
    return jsonb_build_object('ok',false,'code','rate_limited','retry_after',ceil(extract(epoch from entry.blocked_until - v_now)));
  end if;
  if entry.blocked_until is not null then
    entry.failures := 0;
    update pos_private.credentials set failures=0, blocked_until=null where rol=p_role;
  end if;
  if entry.window_start <= v_now - interval '1 minute' then
    entry.attempts := 0;
    entry.window_start := v_now;
  end if;
  if entry.attempts >= 20 then
    return jsonb_build_object('ok',false,'code','rate_limited','retry_after',60);
  end if;
  update pos_private.credentials set attempts=entry.attempts+1, window_start=entry.window_start where rol=p_role;
  if extensions.crypt(p_pin, entry.pin_hash) is distinct from entry.pin_hash then
    update pos_private.credentials set failures=entry.failures+1,
      blocked_until=case when entry.failures+1 >= 5 then v_now + interval '15 minutes' else null end
    where rol=p_role;
    if entry.failures+1 >= 5 then
      return jsonb_build_object('ok',false,'code','rate_limited','retry_after',900);
    end if;
    return jsonb_build_object('ok',false,'code','invalid_credentials');
  end if;
  select u.email into v_email from auth.users u join public.profiles p on p.id=u.id
    where u.id=entry.user_id and p.rol=p_role and p.activo and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= v_now);
  if v_email is null then return jsonb_build_object('ok',false,'code','invalid_credentials'); end if;
  update pos_private.credentials set failures=0, blocked_until=null where rol=p_role;
  return jsonb_build_object('ok',true,'user_id',entry.user_id,'email',v_email,'role',p_role);
end;
$$;
revoke all on function public.pos_configure_pin(text,uuid,text) from public, anon, authenticated;
revoke all on function public.pos_verify_pin(text,text) from public, anon, authenticated;
grant execute on function public.pos_configure_pin(text,uuid,text) to service_role;
grant execute on function public.pos_verify_pin(text,text) to service_role;
notify pgrst, 'reload schema';
commit;
