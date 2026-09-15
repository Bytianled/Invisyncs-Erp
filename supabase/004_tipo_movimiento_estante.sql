-- Módulo de Estanterías — parte 3: distinguir reposición vs. venta en la bitácora
-- Pegar en Supabase → SQL Editor → Run. Es aditivo/no destructivo.

alter table public.movimientos_estante
  add column tipo text not null default 'reposicion' check (tipo in ('reposicion', 'venta'));

-- A partir de ahora todo insert debe indicar su tipo explícitamente;
-- el default de arriba solo protege las filas que ya existían.
alter table public.movimientos_estante alter column tipo drop default;
