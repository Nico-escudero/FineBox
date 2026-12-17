-- La concentración (Eau de Parfum, Eau de Toilette, Extrait/Extract de Parfum, Parfum…)
-- va en ficha_tecnica.concentracion, no en el nombre. Se saca del nombre de los perfumes
-- y, si el campo estaba vacío, se guarda ahí.
with perfumes as (
  select p.id, p.nombre, p.ficha_tecnica,
    (regexp_match(p.nombre,
      '\m(eau\s+de\s+parfum|eau\s+de\s+toilette|eau\s+de\s+cologne|extrait\s+de\s+parfum|extract\s+de\s+parfum|parfum|edp|edt|edc)\M', 'i'))[1] as conc
  from public.productos p
  join public.categorias c on c.id = p.categoria_id
  where c.slug in ('arabes', 'disenador', 'nicho')
)
update public.productos p
set nombre = btrim(regexp_replace(regexp_replace(
      perfumes.nombre,
      '\s*[-–(]?\s*\m(eau\s+de\s+parfum|eau\s+de\s+toilette|eau\s+de\s+cologne|extrait\s+de\s+parfum|extract\s+de\s+parfum|parfum|edp|edt|edc)\M\s*\)?', ' ', 'gi'),
      '\s{2,}', ' ', 'g')),
    ficha_tecnica = case
      when coalesce(btrim(perfumes.ficha_tecnica->>'concentracion'), '') = ''
        then perfumes.ficha_tecnica || jsonb_build_object('concentracion',
          case lower(regexp_replace(perfumes.conc, '\s+', ' ', 'g'))
            when 'eau de parfum' then 'Eau de Parfum'
            when 'edp' then 'Eau de Parfum'
            when 'eau de toilette' then 'Eau de Toilette'
            when 'edt' then 'Eau de Toilette'
            when 'eau de cologne' then 'Eau de Cologne'
            when 'edc' then 'Eau de Cologne'
            when 'parfum' then 'Parfum'
            else 'Extrait de Parfum'
          end)
      else perfumes.ficha_tecnica
    end
from perfumes
where p.id = perfumes.id
  and perfumes.conc is not null
  -- Que no quede vacío si el nombre era solo la concentración.
  and btrim(regexp_replace(perfumes.nombre,
      '\m(eau\s+de\s+parfum|eau\s+de\s+toilette|eau\s+de\s+cologne|extrait\s+de\s+parfum|extract\s+de\s+parfum|parfum|edp|edt|edc)\M', '', 'gi')) <> '';
