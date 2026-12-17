-- El género (Femenino, Masculino, Unisex) va en productos.genero, no en el nombre.
-- Se saca del nombre (con o sin paréntesis). "Femme", "Pour Homme", "For Men"… no se tocan:
-- son parte del nombre comercial. Si el producto no tenía género cargado, se completa.
update public.productos p
set nombre = btrim(regexp_replace(regexp_replace(
      p.nombre, '\s*\(?\s*\m(femenino|femenina|masculino|masculina|unisex)\M\s*\)?\s*', ' ', 'gi'),
      '\s{2,}', ' ', 'g')),
    genero = coalesce(p.genero,
      case lower((regexp_match(p.nombre, '\m(femenin|masculin|unisex)', 'i'))[1])
        when 'femenin' then 'Femenino'
        when 'masculin' then 'Masculino'
        else 'Unisex'
      end)
where p.nombre ~* '\m(femenino|femenina|masculino|masculina|unisex)\M'
  and btrim(regexp_replace(p.nombre, '\m(femenino|femenina|masculino|masculina|unisex)\M', '', 'gi')) !~ '^[\s()]*$';
