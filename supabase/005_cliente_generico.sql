-- Módulo POS — parte 1: Cliente Genérico ("Público en general")
-- Pegar en Supabase → SQL Editor → Run. Es aditivo/no destructivo.

alter table public.clientes
  add column tipo_documento smallint not null default 1, -- catálogo SUNAT: 0 sin doc, 1 DNI, 6 RUC
  add column es_generico boolean not null default false;

-- El único registro comodín para ventas anónimas. Lo ubicamos siempre
-- por `es_generico = true`, nunca por un ID fijo (evita depender de
-- que sea la primera fila insertada en esta base de datos).
insert into public.clientes (nombre, documento, tipo_documento, es_generico)
values ('Público en general', '00000000', 0, true);

-- Nunca debe haber más de un cliente genérico.
create unique index un_cliente_generico on public.clientes (es_generico) where es_generico;
