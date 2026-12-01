-- Permisos reales por rol en PostgreSQL (RLS):
-- Separa Administrador (admin), Cajero (ventas) y Almacén (inventario).
-- Ejecutar en Supabase -> SQL Editor -> Run.

begin;

create or replace function public.mi_rol()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select rol from public.profiles where id = auth.uid() and activo = true;
$$;

revoke all on function public.mi_rol() from public;
grant execute on function public.mi_rol() to authenticated;

-- Limpiar políticas permisivas anteriores
drop policy if exists "usuarios autenticados pueden ver su perfil" on public.profiles;
drop policy if exists "usuarios autenticados acceso total" on public.categorias;
drop policy if exists "usuarios autenticados acceso total" on public.productos;
drop policy if exists "usuarios autenticados acceso total" on public.movimientos_inventario;
drop policy if exists "usuarios autenticados acceso total" on public.clientes;
drop policy if exists "usuarios autenticados acceso total" on public.facturas;
drop policy if exists "usuarios autenticados acceso total" on public.factura_detalle;
drop policy if exists "usuarios autenticados acceso total" on public.proveedores;
drop policy if exists "usuarios autenticados acceso total" on public.ordenes_compra;
drop policy if exists "usuarios autenticados acceso total" on public.orden_compra_detalle;
drop policy if exists "usuarios autenticados acceso total" on public.cuentas_por_pagar;
drop policy if exists "usuarios autenticados acceso total" on public.pagos;
drop policy if exists "usuarios autenticados acceso total" on public.muebles;
drop policy if exists "usuarios autenticados acceso total" on public.estantes;
drop policy if exists "usuarios autenticados acceso total" on public.movimientos_estante;

-- 1) Perfiles: cada usuario ve su propio perfil (y admin ve todos)
create policy "ver perfil propio o admin" on public.profiles
  for select using (auth.uid() = id or public.mi_rol() = 'admin');

-- 2) Categorías: todos leen; admin e inventario crean/editan/borran
create policy "categorias lectura" on public.categorias
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "categorias escritura" on public.categorias
  for all using (public.mi_rol() in ('admin', 'inventario'))
  with check (public.mi_rol() in ('admin', 'inventario'));

-- 3) Productos: todos leen; admin e inventario crean; ventas puede actualizar stock al vender sin estante
create policy "productos lectura" on public.productos
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "productos insert" on public.productos
  for insert with check (public.mi_rol() in ('admin', 'inventario'));
create policy "productos update" on public.productos
  for update using (public.mi_rol() in ('admin', 'inventario', 'ventas'))
  with check (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "productos delete" on public.productos
  for delete using (public.mi_rol() = 'admin');

-- 4) Movimientos de inventario: todos leen/insertan (POS registra salida si no hay estante); solo admin modifica/borra
create policy "movimientos_inv lectura" on public.movimientos_inventario
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "movimientos_inv insert" on public.movimientos_inventario
  for insert with check (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "movimientos_inv admin" on public.movimientos_inventario
  for update using (public.mi_rol() = 'admin') with check (public.mi_rol() = 'admin');
create policy "movimientos_inv delete" on public.movimientos_inventario
  for delete using (public.mi_rol() = 'admin');

-- 5) Muebles y estanterías
create policy "muebles lectura" on public.muebles
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "muebles escritura" on public.muebles
  for all using (public.mi_rol() in ('admin', 'inventario'))
  with check (public.mi_rol() in ('admin', 'inventario'));

create policy "estantes lectura" on public.estantes
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "estantes insert" on public.estantes
  for insert with check (public.mi_rol() in ('admin', 'inventario'));
create policy "estantes update" on public.estantes
  for update using (public.mi_rol() in ('admin', 'inventario', 'ventas'))
  with check (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "estantes delete" on public.estantes
  for delete using (public.mi_rol() in ('admin', 'inventario'));

create policy "mov_estante lectura" on public.movimientos_estante
  for select using (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "mov_estante insert" on public.movimientos_estante
  for insert with check (public.mi_rol() in ('admin', 'inventario', 'ventas'));
create policy "mov_estante delete" on public.movimientos_estante
  for delete using (public.mi_rol() = 'admin');

-- 6) Clientes y Ventas (admin y ventas; anular/borrar solo admin)
create policy "clientes lectura" on public.clientes
  for select using (public.mi_rol() in ('admin', 'ventas'));
create policy "clientes insert" on public.clientes
  for insert with check (public.mi_rol() in ('admin', 'ventas'));
create policy "clientes update" on public.clientes
  for update using (public.mi_rol() in ('admin', 'ventas'))
  with check (public.mi_rol() in ('admin', 'ventas'));
create policy "clientes delete" on public.clientes
  for delete using (public.mi_rol() = 'admin');

create policy "facturas lectura" on public.facturas
  for select using (public.mi_rol() in ('admin', 'ventas'));
create policy "facturas insert" on public.facturas
  for insert with check (public.mi_rol() in ('admin', 'ventas'));
create policy "facturas update" on public.facturas
  for update using (public.mi_rol() = 'admin')
  with check (public.mi_rol() = 'admin');
create policy "facturas delete" on public.facturas
  for delete using (public.mi_rol() = 'admin');

create policy "factura_detalle lectura" on public.factura_detalle
  for select using (public.mi_rol() in ('admin', 'ventas'));
create policy "factura_detalle insert" on public.factura_detalle
  for insert with check (public.mi_rol() in ('admin', 'ventas'));
create policy "factura_detalle delete" on public.factura_detalle
  for delete using (public.mi_rol() = 'admin');

-- 7) Proveedores, Órdenes de compra y Cuentas por pagar
create policy "proveedores lectura" on public.proveedores
  for select using (public.mi_rol() in ('admin', 'inventario'));
create policy "proveedores escritura" on public.proveedores
  for all using (public.mi_rol() = 'admin') with check (public.mi_rol() = 'admin');

create policy "ordenes lectura" on public.ordenes_compra
  for select using (public.mi_rol() in ('admin', 'inventario'));
create policy "ordenes insert" on public.ordenes_compra
  for insert with check (public.mi_rol() = 'admin');
create policy "ordenes update" on public.ordenes_compra
  for update using (public.mi_rol() in ('admin', 'inventario'))
  with check (public.mi_rol() in ('admin', 'inventario'));
create policy "ordenes delete" on public.ordenes_compra
  for delete using (public.mi_rol() = 'admin');

create policy "orden_detalle lectura" on public.orden_compra_detalle
  for select using (public.mi_rol() in ('admin', 'inventario'));
create policy "orden_detalle escritura" on public.orden_compra_detalle
  for all using (public.mi_rol() = 'admin') with check (public.mi_rol() = 'admin');

create policy "cxp lectura" on public.cuentas_por_pagar
  for select using (public.mi_rol() = 'admin');
create policy "cxp insert" on public.cuentas_por_pagar
  for insert with check (public.mi_rol() in ('admin', 'inventario'));
create policy "cxp update_delete" on public.cuentas_por_pagar
  for update using (public.mi_rol() = 'admin') with check (public.mi_rol() = 'admin');
create policy "cxp delete" on public.cuentas_por_pagar
  for delete using (public.mi_rol() = 'admin');

-- 8) Pagos: ventas lee/registra cobros; admin todo
create policy "pagos lectura" on public.pagos
  for select using (public.mi_rol() in ('admin', 'ventas'));
create policy "pagos insert" on public.pagos
  for insert with check (
    public.mi_rol() = 'admin'
    or (public.mi_rol() = 'ventas' and tipo = 'cobro')
  );
create policy "pagos delete" on public.pagos
  for delete using (public.mi_rol() = 'admin');

notify pgrst, 'reload schema';
commit;
