-- Módulo de Estanterías — parte 2: reposición (traspaso almacén -> estante)
-- Pegar en Supabase → SQL Editor → Run. Es aditivo: no toca las tablas existentes.

create table public.movimientos_estante (
  id bigint generated always as identity primary key,
  estante_producto_id bigint not null references public.estante_productos (id) on delete cascade,
  cantidad integer not null check (cantidad > 0),
  usuario_id uuid references public.profiles (id) on delete set null,
  fecha timestamptz not null default now()
);

alter table public.movimientos_estante enable row level security;

create policy "usuarios autenticados acceso total" on public.movimientos_estante
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
