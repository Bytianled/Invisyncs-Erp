-- Los gráficos del Dashboard se actualizan solos con cada venta o
-- anulación: para eso Supabase tiene que emitir los cambios de estas
-- tablas por Realtime (por defecto no emite nada de ninguna tabla).
alter publication supabase_realtime add table public.facturas, public.factura_detalle;
