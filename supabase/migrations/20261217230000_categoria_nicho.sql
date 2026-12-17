-- Perfumes de nicho: va después de Perfumes de diseñador, con la misma ficha que los otros perfumes.
-- El código la trata como perfume por el slug 'nicho' (SLUGS_PERFUME): pide género y presentación.

do $$
declare
  pos int;
begin
  if exists (select 1 from public.categorias where slug = 'nicho') then
    return;
  end if;
  select orden into pos from public.categorias where slug = 'disenador';
  pos := coalesce(pos, (select max(orden) from public.categorias)) + 1;
  update public.categorias set orden = orden + 1 where orden >= pos;
  insert into public.categorias (slug, nombre, orden, visible_en_web, campos)
  values ('nicho', 'Perfumes de nicho', pos, true, '[
    {"key":"notas_salida","label":"Notas de salida","placeholder":"Ej.: bergamota, pimienta rosa"},
    {"key":"notas_corazon","label":"Notas de corazón","placeholder":"Ej.: lavanda, jazmín"},
    {"key":"notas_fondo","label":"Notas de fondo","placeholder":"Ej.: vainilla, ámbar"},
    {"key":"familia_olfativa","label":"Familia olfativa","placeholder":"Ej.: Oriental especiada"}
  ]'::jsonb);
end $$;
