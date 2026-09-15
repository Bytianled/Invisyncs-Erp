-- ERP / DSS — esquema inicial (Fase 1: fundamento)
-- Pegar completo en Supabase → SQL Editor → Run.
-- Cubre: perfiles de usuario, inventario, ventas, compras, contabilidad.
-- La alerta de reposición por estante (ubicaciones) se agrega en la Fase 6.

-- ============================================================
-- Perfiles de usuario
-- Supabase ya trae autenticación (auth.users). Guardamos aquí
-- los datos propios del negocio (nombre, rol) enlazados a esa tabla.
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  rol text not null default 'admin' check (rol in ('admin', 'ventas', 'compras', 'inventario', 'contabilidad')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Crea automáticamente un perfil cuando alguien se registra
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Inventario
-- ============================================================
create table public.categorias (
  id bigint generated always as identity primary key,
  nombre text not null
);

create table public.productos (
  id bigint generated always as identity primary key,
  codigo text not null unique,
  nombre text not null,
  descripcion text,
  categoria_id bigint references public.categorias (id) on delete set null,
  precio_compra numeric(12, 2) not null default 0,
  precio_venta numeric(12, 2) not null default 0,
  stock_actual integer not null default 0,
  stock_minimo integer not null default 0,
  unidad_medida text not null default 'unidad',
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.movimientos_inventario (
  id bigint generated always as identity primary key,
  producto_id bigint not null references public.productos (id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'salida', 'ajuste')),
  cantidad integer not null,
  motivo text,
  referencia_tipo text,
  referencia_id bigint,
  usuario_id uuid references public.profiles (id) on delete set null,
  fecha timestamptz not null default now()
);

-- ============================================================
-- Ventas
-- ============================================================
create table public.clientes (
  id bigint generated always as identity primary key,
  nombre text not null,
  documento text,
  email text,
  telefono text,
  direccion text,
  created_at timestamptz not null default now()
);

create table public.facturas (
  id bigint generated always as identity primary key,
  numero_factura text not null unique,
  cliente_id bigint not null references public.clientes (id),
  usuario_id uuid references public.profiles (id) on delete set null,
  fecha timestamptz not null default now(),
  subtotal numeric(12, 2) not null default 0,
  impuesto numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'pagada', 'anulada')),
  created_at timestamptz not null default now()
);

create table public.factura_detalle (
  id bigint generated always as identity primary key,
  factura_id bigint not null references public.facturas (id) on delete cascade,
  producto_id bigint not null references public.productos (id),
  cantidad integer not null,
  precio_unitario numeric(12, 2) not null,
  subtotal numeric(12, 2) not null
);

-- ============================================================
-- Compras
-- ============================================================
create table public.proveedores (
  id bigint generated always as identity primary key,
  nombre text not null,
  documento text,
  email text,
  telefono text,
  direccion text,
  created_at timestamptz not null default now()
);

create table public.ordenes_compra (
  id bigint generated always as identity primary key,
  numero_orden text not null unique,
  proveedor_id bigint not null references public.proveedores (id),
  usuario_id uuid references public.profiles (id) on delete set null,
  fecha timestamptz not null default now(),
  subtotal numeric(12, 2) not null default 0,
  impuesto numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'recibida', 'anulada')),
  created_at timestamptz not null default now()
);

create table public.orden_compra_detalle (
  id bigint generated always as identity primary key,
  orden_id bigint not null references public.ordenes_compra (id) on delete cascade,
  producto_id bigint not null references public.productos (id),
  cantidad integer not null,
  precio_unitario numeric(12, 2) not null,
  subtotal numeric(12, 2) not null
);

-- ============================================================
-- Contabilidad / Finanzas
-- ============================================================
create table public.cuentas_por_cobrar (
  id bigint generated always as identity primary key,
  factura_id bigint not null references public.facturas (id) on delete cascade,
  monto numeric(12, 2) not null,
  saldo_pendiente numeric(12, 2) not null,
  fecha_vencimiento date not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'parcial', 'pagada'))
);

create table public.cuentas_por_pagar (
  id bigint generated always as identity primary key,
  orden_id bigint not null references public.ordenes_compra (id) on delete cascade,
  monto numeric(12, 2) not null,
  saldo_pendiente numeric(12, 2) not null,
  fecha_vencimiento date not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'parcial', 'pagada'))
);

create table public.pagos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('cobro', 'pago')),
  cuenta_id bigint not null,
  monto numeric(12, 2) not null,
  metodo_pago text not null default 'efectivo',
  fecha timestamptz not null default now(),
  usuario_id uuid references public.profiles (id) on delete set null
);

-- ============================================================
-- Seguridad (RLS)
-- Por ahora: cualquier usuario que inició sesión puede leer/escribir todo.
-- TODO fase posterior: separar permisos por rol (ventas solo ventas, etc.)
-- ============================================================
alter table public.profiles enable row level security;
alter table public.categorias enable row level security;
alter table public.productos enable row level security;
alter table public.movimientos_inventario enable row level security;
alter table public.clientes enable row level security;
alter table public.facturas enable row level security;
alter table public.factura_detalle enable row level security;
alter table public.proveedores enable row level security;
alter table public.ordenes_compra enable row level security;
alter table public.orden_compra_detalle enable row level security;
alter table public.cuentas_por_cobrar enable row level security;
alter table public.cuentas_por_pagar enable row level security;
alter table public.pagos enable row level security;

create policy "usuarios autenticados pueden ver su perfil" on public.profiles
  for select using (auth.uid() = id);

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'categorias', 'productos', 'movimientos_inventario', 'clientes',
      'facturas', 'factura_detalle', 'proveedores', 'ordenes_compra',
      'orden_compra_detalle', 'cuentas_por_cobrar', 'cuentas_por_pagar', 'pagos'
    ])
  loop
    execute format(
      'create policy "usuarios autenticados acceso total" on public.%I for all using (auth.role() = ''authenticated'') with check (auth.role() = ''authenticated'')',
      t
    );
  end loop;
end $$;

-- ============================================================
-- Datos semilla
-- ============================================================
insert into public.categorias (nombre) values ('General'), ('Electrónica'), ('Oficina');
