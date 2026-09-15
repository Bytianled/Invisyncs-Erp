-- Kardex por Promedio Ponderado: cada movimiento real de inventario (no
-- las reposiciones internas almacén<->estante, que no cambian cuánto
-- posee el negocio en total) queda con su costo unitario, para poder
-- reconstruir un historial valorizado con saldo corriente.
alter table public.movimientos_inventario add column costo_unitario numeric(12, 2);
alter table public.movimientos_estante add column costo_unitario numeric(12, 2);
