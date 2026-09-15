-- Un mueble contiene varios "estantes" apilados, no "niveles" — corrige
-- el nombre para que coincida con el término real del negocio.
alter table public.niveles_estante rename to estantes;
alter table public.estantes rename column numero_nivel to numero_estante;
alter index public.niveles_estante_producto_unico rename to estantes_producto_unico;

alter table public.movimientos_nivel rename to movimientos_estante;
alter table public.movimientos_estante rename column nivel_id to estante_id;
