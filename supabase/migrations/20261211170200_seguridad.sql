-- FineBox Tandil — seguridad: RLS en todas las tablas + privilegios por columna

alter table public.admins                enable row level security;
alter table public.categorias            enable row level security;
alter table public.configuracion_precios enable row level security;
alter table public.productos             enable row level security;
alter table public.producto_costos       enable row level security;
alter table public.producto_fotos        enable row level security;
alter table public.movimientos_stock     enable row level security;

-- ─────────────────────────────────────────────────────────────
-- categorias: público ve las visibles; admin todo
-- ─────────────────────────────────────────────────────────────
create policy categorias_select_publico on public.categorias
  for select to anon, authenticated
  using (visible_en_web);

create policy categorias_admin on public.categorias
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- productos: público ve visibles (producto y categoría); admin todo
-- ─────────────────────────────────────────────────────────────
create policy productos_select_publico on public.productos
  for select to anon, authenticated
  using (
    visible_en_web
    and exists (
      select 1 from public.categorias c
      where c.id = productos.categoria_id and c.visible_en_web
    )
  );

create policy productos_admin on public.productos
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- producto_fotos: público ve fotos de productos visibles; admin todo
-- ─────────────────────────────────────────────────────────────
create policy producto_fotos_select_publico on public.producto_fotos
  for select to anon, authenticated
  using (
    exists (
      select 1
      from public.productos p
      join public.categorias c on c.id = p.categoria_id
      where p.id = producto_fotos.producto_id
        and p.visible_en_web and c.visible_en_web
    )
  );

create policy producto_fotos_admin on public.producto_fotos
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- Solo admin: costos, configuración, movimientos, admins
-- ─────────────────────────────────────────────────────────────
create policy producto_costos_admin on public.producto_costos
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy configuracion_precios_admin on public.configuracion_precios
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy movimientos_stock_admin_select on public.movimientos_stock
  for select to authenticated
  using ((select public.is_admin()));

-- Los movimientos son un historial: se insertan, no se editan ni se borran.
create policy movimientos_stock_admin_insert on public.movimientos_stock
  for insert to authenticated
  with check ((select public.is_admin()));

create policy admins_admin on public.admins
  for select to authenticated
  using ((select public.is_admin()));

-- ─────────────────────────────────────────────────────────────
-- Privilegios
-- ─────────────────────────────────────────────────────────────

-- anon nunca toca tablas privadas (RLS ya lo bloquea; esto es doble cerrojo).
revoke all on public.producto_costos, public.configuracion_precios,
              public.movimientos_stock, public.admins from anon;
revoke all on public.lista_precios, public.resumen_admin from anon;

-- anon: solo lectura en tablas públicas, y en productos SIN la columna stock.
revoke all on public.categorias, public.productos, public.producto_fotos from anon;
grant select on public.categorias, public.producto_fotos to anon;
grant select (
  id, categoria_id, marca, nombre, genero, tipo, presentacion, descripcion,
  ficha_tecnica, estado_stock, visible_en_web, destacado, created_at, updated_at
) on public.productos to anon;
grant select on public.catalogo_publico to anon;

-- authenticated: stock solo cambia vía movimientos_stock (trigger security definer).
revoke insert, update on public.productos from authenticated;
grant insert (
  categoria_id, marca, nombre, genero, tipo, presentacion, descripcion,
  ficha_tecnica, visible_en_web, destacado
) on public.productos to authenticated;
grant update (
  categoria_id, marca, nombre, genero, tipo, presentacion, descripcion,
  ficha_tecnica, visible_en_web, destacado
) on public.productos to authenticated;

-- movimientos: sin update/delete para nadie del cliente.
revoke update, delete on public.movimientos_stock from authenticated;
-- admins: se gestionan desde el SQL editor, no desde el cliente.
revoke insert, update, delete on public.admins from authenticated;
