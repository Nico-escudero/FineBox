-- FineBox Tandil — nombres de producto capitalizados
-- Cada palabra del nombre: primera letra en mayúscula y el resto en minúscula
-- ("body templation" → "Body Templation"). Se aplica al guardar, venga del
-- panel, de la importación de la planilla o de donde sea, y a lo ya cargado.

create or replace function public.capitalizar(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select string_agg(upper(left(w, 1)) || lower(substr(w, 2)), ' ' order by n)
  from regexp_split_to_table(btrim(p_texto), '\s+') with ordinality as t(w, n)
  where w <> '';
$$;

create or replace function public.tg_capitalizar_nombre()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nombre := coalesce(public.capitalizar(new.nombre), new.nombre);
  return new;
end;
$$;

create trigger productos_capitalizar_nombre
  before insert or update of nombre on public.productos
  for each row execute function public.tg_capitalizar_nombre();

update public.productos
set nombre = public.capitalizar(nombre)
where nombre is distinct from public.capitalizar(nombre);
