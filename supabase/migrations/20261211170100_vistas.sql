-- FineBox Tandil — vistas
-- Todas con security_invoker: respetan el RLS de quien consulta.

-- ─────────────────────────────────────────────────────────────
-- lista_precios (solo admin): misma fórmula que la hoja LISTA DE PRECIOS.
-- USD truncado a 2 decimales (no redondeado); pesos sobre el USD truncado.
-- ─────────────────────────────────────────────────────────────
create view public.lista_precios
with (security_invoker = on)
as
with base as (
  select
    p.id as producto_id,
    p.marca,
    p.nombre,
    p.visible_en_web,
    c.slug as categoria_slug,
    c.nombre as categoria_nombre,
    c.orden as categoria_orden,
    p.stock,
    pc.costo_usd,
    pc.pasador_pct,
    cfg.dolar_blue_venta,
    cfg.margen_mayorista_ext_pct,
    cfg.margen_mayorista_pct,
    cfg.margen_minorista_pct,
    trunc(pc.costo_usd * (1 + pc.pasador_pct / 100), 2) as base_usd
  from public.productos p
  join public.categorias c on c.id = p.categoria_id
  join public.producto_costos pc on pc.producto_id = p.id
  cross join public.configuracion_precios cfg
  where public.is_admin()
),
usd as (
  select
    b.*,
    trunc(b.base_usd * (1 + b.margen_mayorista_ext_pct / 100), 2) as mayorista_ext_usd,
    trunc(b.base_usd * (1 + b.margen_mayorista_pct / 100), 2) as mayorista_usd,
    trunc(b.base_usd * (1 + b.margen_minorista_pct / 100), 2) as minorista_usd
  from base b
)
select
  u.producto_id,
  u.marca,
  u.nombre,
  u.visible_en_web,
  u.categoria_slug,
  u.categoria_nombre,
  u.categoria_orden,
  u.stock,
  u.costo_usd,
  u.pasador_pct,
  u.base_usd,
  u.mayorista_ext_usd,
  u.mayorista_usd,
  u.minorista_usd,
  round(u.mayorista_ext_usd * u.dolar_blue_venta, 2) as mayorista_ext_ars,
  round(u.mayorista_usd * u.dolar_blue_venta, 2) as mayorista_ars,
  round(u.minorista_usd * u.dolar_blue_venta, 2) as minorista_ars,
  (u.costo_usd = 0) as falta_costo
from usd u;

-- ─────────────────────────────────────────────────────────────
-- catalogo_publico: lo que ve el sitio. Nunca stock exacto, costos ni precios.
-- ─────────────────────────────────────────────────────────────
create view public.catalogo_publico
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
  ) as fotos
from public.productos p
join public.categorias c on c.id = p.categoria_id
where p.visible_en_web and c.visible_en_web;

-- ─────────────────────────────────────────────────────────────
-- resumen_admin (solo admin)
-- ─────────────────────────────────────────────────────────────
create view public.resumen_admin
with (security_invoker = on)
as
select
  count(*)::integer as productos_cargados,
  coalesce(sum(p.stock), 0)::integer as unidades_en_stock,
  count(*) filter (where p.stock = 0)::integer as sin_stock,
  count(*) filter (where pc.costo_usd = 0)::integer as sin_costo,
  coalesce(sum(p.stock * pc.costo_usd), 0)::numeric(14,2) as stock_valorizado_usd
from public.productos p
join public.producto_costos pc on pc.producto_id = p.id
where public.is_admin();
