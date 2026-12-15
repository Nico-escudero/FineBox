-- FineBox Tandil — stock disponible en la web
-- El carrito no deja pedir más unidades de las que hay. Para eso la web
-- necesita saber cuántas quedan: se expone solo ese número y solo para
-- productos visibles (la columna productos.stock sigue cerrada para anon).

create or replace function public.stock_publico(p_producto uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select p.stock
  from public.productos p
  join public.categorias c on c.id = p.categoria_id
  where p.id = p_producto and p.visible_en_web and c.visible_en_web;
$$;

revoke all on function public.stock_publico(uuid) from public;
grant execute on function public.stock_publico(uuid) to anon, authenticated;

-- La columna nueva va al final para poder reemplazar la vista.
create or replace view public.catalogo_publico
with (security_invoker = on)
as
select
  p.id,
  c.slug as categoria_slug,
  c.nombre as categoria_nombre,
  c.orden as categoria_orden,
  p.marca,
  p.nombre,
  p.genero,
  p.tipo,
  p.presentacion,
  p.descripcion,
  p.ficha_tecnica,
  p.destacado,
  p.estado_stock,
  coalesce(
    (select array_agg(f.path order by f.orden, f.id)
     from public.producto_fotos f
     where f.producto_id = p.id),
    '{}'::text[]
  ) as fotos,
  public.precio_publico(p.id) as precio_ars,
  public.stock_publico(p.id) as stock_disponible
from public.productos p
join public.categorias c on c.id = p.categoria_id
where p.visible_en_web and c.visible_en_web;
