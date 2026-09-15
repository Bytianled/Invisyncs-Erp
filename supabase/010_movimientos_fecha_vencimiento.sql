-- Recepción de Mercancía captura, por cada lote recibido, su fecha de
-- vencimiento — queda como un dato más de la bitácora de movimientos
-- (registro simple: no se abre un módulo de lotes/FEFO, el stock del
-- producto sigue siendo un solo número).
alter table public.movimientos_inventario add column fecha_vencimiento date;
