-- FineBox Tandil — pasadores
-- Cada producto usa el pasador con el que se compró: un porcentaje sobre el
-- costo (15 %, 5 %) o un monto fijo en pesos por unidad ($3.000).
-- El catálogo de pasadores lo carga la clienta desde el panel.

-- ─────────────────────────────────────────────────────────────
-- pasadores (catálogo, solo admin)
-- ─────────────────────────────────────────────────────────────
create table public.pasadores (
  id smallint generated always as identity primary key,
  nombre text not null check (length(trim(nombre)) > 0),
  tipo text not null check (tipo in ('pct', 'ars')),
  valor numeric(12,2) not null check (valor >= 0),
  created_at timestamptz not null default now(),
  unique (tipo, valor)
);

alter table public.pasadores enable row level security;

create policy pasadores_admin on public.pasadores
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.pasadores from anon;

insert into public.pasadores (nombre, tipo, valor) values
  ('15 %', 'pct', 15),
  ('5 %', 'pct', 5),
  ('$3.000 fijo', 'ars', 3000);

-- ─────────────────────────────────────────────────────────────
-- producto_costos: monto fijo en pesos (se suma convertido a USD)
-- ─────────────────────────────────────────────────────────────
alter table public.producto_costos
  add column pasador_ars numeric(12,2) not null default 0 check (pasador_ars >= 0);

-- ─────────────────────────────────────────────────────────────
-- lista_precios: base = costo × (1 + pasador%) + pasador$ / dólar
-- Cada término truncado a 2 decimales (igual que el panel).
-- La columna nueva va al final para poder reemplazar la vista.
-- ─────────────────────────────────────────────────────────────
create or replace view public.lista_precios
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
    pc.pasador_ars,
    cfg.dolar_blue_venta,
    cfg.margen_mayorista_ext_pct,
    cfg.margen_mayorista_pct,
    cfg.margen_minorista_pct,
    trunc(pc.costo_usd * (1 + pc.pasador_pct / 100), 2)
      + coalesce(trunc(pc.pasador_ars / nullif(cfg.dolar_blue_venta, 0), 2), 0) as base_usd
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
  (u.costo_usd = 0) as falta_costo,
  u.pasador_ars
from usd u;

revoke all on public.lista_precios from anon;
