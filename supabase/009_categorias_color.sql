-- Identidad visual para el módulo de Categorías: cada categoría lleva un
-- color, para que el cajero la reconozca de un vistazo sin tener que leer
-- el nombre completo.
alter table public.categorias
  add column color text not null default '#8a8570';
