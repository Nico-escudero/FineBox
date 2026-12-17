-- Concentración del perfume (Eau de Parfum, Eau de Toilette, Extrait de Parfum…) como
-- primer campo de la ficha de las categorías de perfumes, para no meterla en el nombre.
update public.categorias
set campos = '[{"key":"concentracion","label":"Concentración","placeholder":"Ej.: Eau de Parfum, Eau de Toilette, Extrait de Parfum"}]'::jsonb || campos
where slug in ('arabes', 'disenador', 'nicho')
  and not exists (select 1 from jsonb_array_elements(campos) e where e->>'key' = 'concentracion');
