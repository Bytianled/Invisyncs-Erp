-- Rediseño de Estanterías como "Gemelo Digital": mapa 2D interactivo del
-- local (muebles con posición X/Y) en vez de una lista de texto plano.
-- Reemplaza estantes/estante_productos/movimientos_estante por
-- muebles/niveles_estante/movimientos_nivel.
--
-- Se mantiene la separación stock-almacén vs stock-estante ya existente:
-- niveles_estante.stock_logico_actual sigue siendo independiente de
-- productos.stock_actual, exactamente como antes en estante_productos
-- (ej. stock general 50 = 30 en almacén + 20 en el nivel; una venta de 2
-- baja el nivel a 18, el almacén se mantiene en 30, el general baja a 48).

create table public.muebles (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('G', 'R')), -- G = góndola, R = refrigeradora
  identificador text not null,
  posicion_x integer not null default 0,
  posicion_y integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.niveles_estante (
  id bigint generated always as identity primary key,
  mueble_id bigint not null references public.muebles (id) on delete cascade,
  numero_nivel integer not null,
  producto_id bigint references public.productos (id) on delete set null,
  capacidad_maxima integer not null default 1 check (capacidad_maxima > 0),
  stock_minimo_alerta integer not null default 0 check (stock_minimo_alerta >= 0),
  stock_logico_actual integer not null default 0,
  created_at timestamptz not null default now(),
  unique (mueble_id, numero_nivel)
);

-- Igual que antes con estante_productos.producto_id unique: un producto
-- solo puede tener UN nivel "principal" en todo el local.
create unique index niveles_estante_producto_unico
  on public.niveles_estante (producto_id) where producto_id is not null;

create table public.movimientos_nivel (
  id bigint generated always as identity primary key,
  nivel_id bigint not null references public.niveles_estante (id) on delete cascade,
  tipo text not null check (tipo in ('reposicion', 'venta')),
  cantidad integer not null check (cantidad > 0),
  usuario_id uuid references public.profiles (id) on delete set null,
  fecha timestamptz not null default now()
);

-- ============================================================
-- Migración de datos existentes (se preservan los IDs para que
-- movimientos_estante -> movimientos_nivel no necesite remapeo).
-- Cada estante viejo se ubica en una grilla de 6 columnas y arranca
-- como góndola — el admin reubica y ajusta el tipo desde el mapa.
-- ============================================================
insert into public.muebles (id, tipo, identificador, posicion_x, posicion_y, created_at)
overriding system value
select
  id,
  'G',
  nombre || coalesce(' — ' || ubicacion, ''),
  mod(id - 1, 6),
  (id - 1) / 6,
  created_at
from public.estantes;

insert into public.niveles_estante (id, mueble_id, numero_nivel, producto_id, capacidad_maxima, stock_minimo_alerta, stock_logico_actual, created_at)
overriding system value
select
  id,
  estante_id,
  row_number() over (partition by estante_id order by id),
  producto_id,
  capacidad_maxima,
  stock_minimo_alerta,
  stock_logico_actual,
  created_at
from public.estante_productos;

insert into public.movimientos_nivel (id, nivel_id, tipo, cantidad, usuario_id, fecha)
overriding system value
select id, estante_producto_id, tipo, cantidad, usuario_id, fecha
from public.movimientos_estante;

select setval(pg_get_serial_sequence('public.muebles', 'id'), coalesce((select max(id) from public.muebles), 1));
select setval(pg_get_serial_sequence('public.niveles_estante', 'id'), coalesce((select max(id) from public.niveles_estante), 1));
select setval(pg_get_serial_sequence('public.movimientos_nivel', 'id'), coalesce((select max(id) from public.movimientos_nivel), 1));

drop table public.movimientos_estante;
drop table public.estante_productos;
drop table public.estantes;

-- Seguridad: mismo criterio que el resto del sistema por ahora.
alter table public.muebles enable row level security;
alter table public.niveles_estante enable row level security;
alter table public.movimientos_nivel enable row level security;

create policy "usuarios autenticados acceso total" on public.muebles
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "usuarios autenticados acceso total" on public.niveles_estante
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "usuarios autenticados acceso total" on public.movimientos_nivel
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
