-- Modelo de negocio real: minimarket de caja única, venta al público (B2C),
-- pago inmediato y validado (efectivo o Yape) antes de emitir el comprobante.
-- No se otorga crédito a clientes, así que "cuentas por cobrar" deja de
-- tener sentido: una factura nace pagada, o queda anulada si hay devolución.

-- 1) Los pagos de una venta (tipo='cobro') ahora se registran directo contra
--    la factura, no contra una cuenta por cobrar intermedia.
alter table public.pagos
  add column factura_id bigint references public.facturas (id) on delete cascade;

update public.pagos p
set factura_id = c.factura_id
from public.cuentas_por_cobrar c
where p.tipo = 'cobro' and p.cuenta_id = c.id;

alter table public.pagos
  alter column cuenta_id drop not null,
  add constraint pagos_cuenta_o_factura_check check (
    (tipo = 'cobro' and factura_id is not null) or
    (tipo = 'pago' and cuenta_id is not null)
  );

-- 2) Toda factura que exista ya se cobró (no hay crédito) — solo puede
--    quedar 'pagada' o 'anulada' si hay una devolución post-venta.
update public.facturas set estado = 'pagada' where estado = 'pendiente';

alter table public.facturas
  drop constraint facturas_estado_check,
  add constraint facturas_estado_check check (estado in ('pagada', 'anulada')),
  alter column estado set default 'pagada';

-- 3) El módulo de cuentas por cobrar ya no aplica a este negocio.
drop table public.cuentas_por_cobrar;
