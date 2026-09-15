-- Anular una factura ahora revierte el stock que la venta descontó — hace
-- falta un tercer tipo de movimiento de estante ('devolucion': suma al
-- estante sin tocar el almacén, a diferencia de 'reposicion' que sí saca
-- del almacén). El nombre del constraint quedó como "movimientos_nivel_..."
-- porque así se llamó la tabla antes de renombrarla (ver 007/008).
alter table public.movimientos_estante
  drop constraint movimientos_nivel_tipo_check,
  add constraint movimientos_estante_tipo_check check (tipo in ('reposicion', 'venta', 'devolucion'));
