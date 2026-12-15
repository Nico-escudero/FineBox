-- FineBox Tandil — notas de venta (módulo Facturación del panel)
-- Reemplaza la hoja FACTURA de la planilla. Una nota guarda los precios del
-- momento en que se emitió: si después cambia el dólar o un costo, la nota no cambia.

create table public.notas (
  id uuid primary key default gen_random_uuid(),
  numero integer generated always as identity unique,
  cliente text check (cliente is null or length(trim(cliente)) > 0),
  tipo_venta text not null check (tipo_venta in ('mayorista_ext', 'mayorista', 'minorista')),
  moneda text not null check (moneda in ('USD', 'ARS')),
  dolar_blue_venta numeric(10,2) not null,
  total numeric(14,2) not null default 0,
  descuenta_stock boolean not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index notas_created_at_idx on public.notas (created_at desc);

create table public.nota_items (
  id uuid primary key default gen_random_uuid(),
  nota_id uuid not null references public.notas (id) on delete cascade,
  orden smallint not null,
  -- Si se borra el producto, el renglón queda con su descripción.
  producto_id uuid references public.productos (id) on delete set null,
  categoria text not null,
  descripcion text not null,
  cantidad integer not null check (cantidad > 0),
  precio_unitario numeric(14,2) not null check (precio_unitario >= 0),
  importe numeric(14,2) not null check (importe >= 0)
);

create index nota_items_nota_idx on public.nota_items (nota_id, orden);
create index nota_items_producto_idx on public.nota_items (producto_id);

alter table public.notas enable row level security;
alter table public.nota_items enable row level security;

-- Historial: solo admin, se leen y se crean (por la RPC), no se editan.
create policy notas_admin_select on public.notas
  for select to authenticated using ((select public.is_admin()));
create policy notas_admin_insert on public.notas
  for insert to authenticated with check ((select public.is_admin()));
-- La RPC escribe el total al final de la misma transacción.
create policy notas_admin_update on public.notas
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy nota_items_admin_select on public.nota_items
  for select to authenticated using ((select public.is_admin()));
create policy nota_items_admin_insert on public.nota_items
  for insert to authenticated with check ((select public.is_admin()));

revoke all on public.notas, public.nota_items from anon;
revoke update, delete, truncate on public.notas, public.nota_items from authenticated;
grant update (total) on public.notas to authenticated;

-- ─────────────────────────────────────────────────────────────
-- RPC: crear una nota. Los precios salen de lista_precios (misma fórmula
-- que el panel y la hoja). Si p_descontar, resta el stock con movimientos
-- 'venta'; si no alcanza el stock de algún producto, no se guarda nada.
-- p_items: [{ "producto_id": uuid, "cantidad": int }, ...]
-- ─────────────────────────────────────────────────────────────
create or replace function public.crear_nota(
  p_tipo_venta text,
  p_moneda text,
  p_items jsonb,
  p_descontar boolean default true,
  p_cliente text default null
)
returns public.notas
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nota public.notas;
  v_item record;
  v_lp record;
  v_precio numeric(14,2);
  v_importe numeric(14,2);
  v_total numeric(14,2) := 0;
begin
  if not public.is_admin() then
    raise exception 'Tu usuario no tiene acceso al panel' using errcode = '42501';
  end if;
  if p_tipo_venta not in ('mayorista_ext', 'mayorista', 'minorista') then
    raise exception 'Tipo de venta inválido: %', p_tipo_venta;
  end if;
  if p_moneda not in ('USD', 'ARS') then
    raise exception 'Moneda inválida: %', p_moneda;
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La nota no tiene productos';
  end if;

  insert into public.notas (cliente, tipo_venta, moneda, dolar_blue_venta, descuenta_stock)
  values (
    nullif(trim(p_cliente), ''),
    p_tipo_venta,
    p_moneda,
    (select c.dolar_blue_venta from public.configuracion_precios c where c.id),
    coalesce(p_descontar, true)
  )
  returning * into v_nota;

  for v_item in
    select (e ->> 'producto_id')::uuid as producto_id, (e ->> 'cantidad')::integer as cantidad, t.ord
    from jsonb_array_elements(p_items) with ordinality as t(e, ord)
  loop
    if v_item.cantidad is null or v_item.cantidad <= 0 then
      raise exception 'La cantidad tiene que ser mayor a 0';
    end if;

    select lp.* into v_lp from public.lista_precios lp where lp.producto_id = v_item.producto_id;
    if not found then
      raise exception 'Un producto de la nota ya no existe. Sacalo y probá de nuevo.';
    end if;
    if v_lp.falta_costo then
      raise exception '"%" no tiene costo cargado: cargalo en Precios antes de facturarlo.',
        trim(coalesce(v_lp.marca || ' ', '') || v_lp.nombre);
    end if;

    v_precio := case p_tipo_venta || '_' || p_moneda
      when 'mayorista_ext_USD' then v_lp.mayorista_ext_usd
      when 'mayorista_USD' then v_lp.mayorista_usd
      when 'minorista_USD' then v_lp.minorista_usd
      when 'mayorista_ext_ARS' then v_lp.mayorista_ext_ars
      when 'mayorista_ARS' then v_lp.mayorista_ars
      when 'minorista_ARS' then v_lp.minorista_ars
    end;
    v_importe := round(v_precio * v_item.cantidad, 2);
    v_total := v_total + v_importe;

    insert into public.nota_items
      (nota_id, orden, producto_id, categoria, descripcion, cantidad, precio_unitario, importe)
    values (
      v_nota.id,
      v_item.ord,
      v_item.producto_id,
      v_lp.categoria_nombre,
      trim(coalesce(v_lp.marca || ' ', '') || v_lp.nombre),
      v_item.cantidad,
      v_precio,
      v_importe
    );

    if v_nota.descuenta_stock then
      insert into public.movimientos_stock (producto_id, cantidad, motivo, nota)
      values (v_item.producto_id, -v_item.cantidad, 'venta', 'Nota N° ' || v_nota.numero);
    end if;
  end loop;

  update public.notas set total = v_total where id = v_nota.id returning * into v_nota;
  return v_nota;
end;
$$;

revoke all on function public.crear_nota(text, text, jsonb, boolean, text) from public, anon;
grant execute on function public.crear_nota(text, text, jsonb, boolean, text) to authenticated;
