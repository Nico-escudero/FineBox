-- FineBox Tandil — precio público en la web
-- La web muestra el precio MINORISTA en pesos. Costos, pasadores, márgenes y
-- las otras listas siguen siendo privados: la función devuelve solo ese número
-- y solo para productos visibles. Sin costo cargado devuelve null ("Consultar").

create or replace function public.precio_publico(p_producto uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select
      cfg.dolar_blue_venta as dolar,
      cfg.margen_minorista_pct as margen,
      pc.costo_usd,
      trunc(pc.costo_usd * (1 + pc.pasador_pct / 100), 2)
        + coalesce(trunc(pc.pasador_ars / nullif(cfg.dolar_blue_venta, 0), 2), 0) as base_usd
    from public.productos p
    join public.categorias c on c.id = p.categoria_id
    join public.producto_costos pc on pc.producto_id = p.id
    cross join public.configuracion_precios cfg
    where p.id = p_producto and p.visible_en_web and c.visible_en_web
  )
  select case when b.costo_usd > 0 and b.dolar > 0
    then round(trunc(b.base_usd * (1 + b.margen / 100), 2) * b.dolar, 2)
  end
  from b;
$$;

revoke all on function public.precio_publico(uuid) from public;
grant execute on function public.precio_publico(uuid) to anon, authenticated;

-- catalogo_publico: la columna nueva va al final para poder reemplazar la vista.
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
  public.precio_publico(p.id) as precio_ars
from public.productos p
join public.categorias c on c.id = p.categoria_id
where p.visible_en_web and c.visible_en_web;
