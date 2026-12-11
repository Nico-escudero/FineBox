-- FineBox Tandil — esquema base
-- Tablas, funciones y triggers. Nombres en español, snake_case.

create extension if not exists pg_trgm with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- admins + is_admin()
-- ─────────────────────────────────────────────────────────────
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- updated_at genérico
-- ─────────────────────────────────────────────────────────────
create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- categorias
-- ─────────────────────────────────────────────────────────────
create table public.categorias (
  id smallint generated always as identity primary key,
  slug text not null unique,
  nombre text not null,
  orden smallint not null default 0,
  visible_en_web boolean not null default true
);

insert into public.categorias (slug, nombre, orden, visible_en_web) values
  ('arabes',       'Perfumes árabes',       1, true),
  ('disenador',    'Perfumes de diseñador', 2, true),
  ('vs',           'Victoria''s Secret',    3, true),
  ('celulares',    'Celulares',             4, true),
  ('parlantes',    'Parlantes',             5, true),
  ('computadoras', 'Computadoras',          6, true),
  ('vapers',       'Vapers',                7, false);

-- ─────────────────────────────────────────────────────────────
-- configuracion_precios (una sola fila)
-- pasador_pct: pasador por defecto para productos nuevos. El panel lo
-- aplica a todos los productos con public.aplicar_pasador_global().
-- ─────────────────────────────────────────────────────────────
create table public.configuracion_precios (
  id boolean primary key default true check (id),
  dolar_blue_venta numeric(10,2) not null default 1670 check (dolar_blue_venta >= 0),
  pasador_pct numeric(5,2) not null default 15 check (pasador_pct >= 0),
  margen_mayorista_ext_pct numeric(6,2) not null default 10 check (margen_mayorista_ext_pct >= 0),
  margen_mayorista_pct numeric(6,2) not null default 25 check (margen_mayorista_pct >= 0),
  margen_minorista_pct numeric(6,2) not null default 50 check (margen_minorista_pct >= 0),
  updated_at timestamptz not null default now()
);

insert into public.configuracion_precios (id) values (true);

create trigger configuracion_precios_updated_at
  before update on public.configuracion_precios
  for each row execute function public.tg_set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- productos
-- ─────────────────────────────────────────────────────────────
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  categoria_id smallint not null references public.categorias (id),
  marca text,
  nombre text not null check (length(trim(nombre)) > 0),
  genero text check (genero in ('Femenino', 'Masculino', 'Unisex')),
  tipo text,
  presentacion text,
  descripcion text,
  ficha_tecnica jsonb not null default '{}'::jsonb,
  stock integer not null default 0 check (stock >= 0),
  -- Estado público derivado del stock. Columna generada para que el sitio
  -- pueda leerla sin tener permiso sobre la columna stock.
  estado_stock text generated always as (
    case when stock > 2 then 'disponible'
         when stock > 0 then 'ultimas_unidades'
         else 'a_pedido' end
  ) stored,
  visible_en_web boolean not null default true,
  destacado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index productos_categoria_id_idx on public.productos (categoria_id);
create index productos_visible_stock_idx on public.productos (visible_en_web, stock);
create index productos_busqueda_trgm_idx on public.productos
  using gin ((coalesce(marca, '') || ' ' || nombre) extensions.gin_trgm_ops);

create trigger productos_updated_at
  before update on public.productos
  for each row execute function public.tg_set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- producto_costos (solo admin)
-- ─────────────────────────────────────────────────────────────
create table public.producto_costos (
  producto_id uuid primary key references public.productos (id) on delete cascade,
  costo_usd numeric(10,2) not null default 0 check (costo_usd >= 0),
  pasador_pct numeric(5,2) not null default 15 check (pasador_pct >= 0)
);

create or replace function public.tg_crear_costos_producto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.producto_costos (producto_id, pasador_pct)
  values (
    new.id,
    coalesce((select c.pasador_pct from public.configuracion_precios c where c.id), 15)
  )
  on conflict (producto_id) do nothing;
  return new;
end;
$$;

create trigger productos_crear_costos
  after insert on public.productos
  for each row execute function public.tg_crear_costos_producto();

-- ─────────────────────────────────────────────────────────────
-- producto_fotos
-- ─────────────────────────────────────────────────────────────
create table public.producto_fotos (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  path text not null,
  orden smallint not null default 0,
  alt text
);

create index producto_fotos_producto_idx on public.producto_fotos (producto_id, orden);

-- ─────────────────────────────────────────────────────────────
-- movimientos_stock: única vía para cambiar productos.stock
-- ─────────────────────────────────────────────────────────────
create table public.movimientos_stock (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  cantidad integer not null check (cantidad <> 0),
  motivo text not null check (motivo in ('venta', 'reposicion', 'ajuste', 'carga_inicial')),
  nota text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index movimientos_stock_producto_idx on public.movimientos_stock (producto_id, created_at desc);

create or replace function public.tg_aplicar_movimiento_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stock integer;
  v_nombre text;
begin
  select p.stock, p.nombre into v_stock, v_nombre
  from public.productos p
  where p.id = new.producto_id
  for update;

  if v_stock + new.cantidad < 0 then
    raise exception 'No alcanza el stock de "%": hay % y querés restar %.',
      v_nombre, v_stock, abs(new.cantidad)
      using errcode = 'P0001', hint = 'stock_insuficiente';
  end if;

  update public.productos
  set stock = v_stock + new.cantidad
  where id = new.producto_id;

  return new;
end;
$$;

create trigger movimientos_stock_aplicar
  after insert on public.movimientos_stock
  for each row execute function public.tg_aplicar_movimiento_stock();

-- ─────────────────────────────────────────────────────────────
-- RPC: aplicar el pasador global a todos los productos (solo admin)
-- ─────────────────────────────────────────────────────────────
create or replace function public.aplicar_pasador_global(p_pasador numeric)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Tu usuario no tiene acceso al panel' using errcode = '42501';
  end if;
  if p_pasador is null or p_pasador < 0 then
    raise exception 'El pasador tiene que ser un número mayor o igual a 0';
  end if;
  update public.configuracion_precios set pasador_pct = p_pasador where id;
  update public.producto_costos set pasador_pct = p_pasador where pasador_pct <> p_pasador;
end;
$$;

revoke all on function public.aplicar_pasador_global(numeric) from public, anon;
grant execute on function public.aplicar_pasador_global(numeric) to authenticated;

-- Las funciones de trigger no se llaman por RPC.
revoke all on function public.tg_set_updated_at() from public, anon, authenticated;
revoke all on function public.tg_crear_costos_producto() from public, anon, authenticated;
revoke all on function public.tg_aplicar_movimiento_stock() from public, anon, authenticated;
