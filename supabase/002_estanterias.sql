-- Módulo de Estanterías (Control Lógico) — parte 1: catálogo + asignación
-- Pegar en Supabase → SQL Editor → Run. Es aditivo: no toca las tablas existentes.

create table public.estantes (
  id bigint generated always as identity primary key,
  nombre text not null,
  ubicacion text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.estante_productos (
  id bigint generated always as identity primary key,
  estante_id bigint not null references public.estantes (id) on delete cascade,
  producto_id bigint not null unique references public.productos (id) on delete cascade,
  capacidad_maxima integer not null check (capacidad_maxima > 0),
  stock_minimo_alerta integer not null default 0 check (stock_minimo_alerta >= 0),
  stock_logico_actual integer not null default 0,
  created_at timestamptz not null default now()
);

-- Seguridad: mismo criterio que el resto del sistema por ahora
-- (cualquier usuario autenticado puede leer/escribir).
alter table public.estantes enable row level security;
alter table public.estante_productos enable row level security;

create policy "usuarios autenticados acceso total" on public.estantes
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "usuarios autenticados acceso total" on public.estante_productos
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
