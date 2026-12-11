-- FineBox Tandil — datos iniciales (planilla LISTA DE PRECIOS)
-- El stock se carga con movimientos 'carga_inicial', nunca escribiendo productos.stock.

create temporary table _seed (categoria text, marca text, nombre text, genero text, tipo text, presentacion text, costo numeric, stock integer);

insert into _seed values
    -- Perfumes árabes
    ('arabes', 'Afnan',         'Supremacy kit hombre',      'Masculino', 'Kit de regalo', null, 57.00, 0),
    ('arabes', 'Al Haramain',   'L''Aventure',               'Femenino',  null, null, 22.50, 1),
    ('arabes', 'Alhambra',      'Salvo',                     'Masculino', null, null, 15.50, 1),
    ('arabes', 'Armaf',         '9 PM',                      'Masculino', null, null, 23.00, 2),
    ('arabes', 'Armaf',         'Club de Nuit Intense Man',  'Masculino', null, null, 25.00, 0),
    ('arabes', 'Bharara',       'King',                      'Masculino', null, null, 42.00, 2),
    ('arabes', 'French Avenue', 'Liquid Brun',               'Unisex',    null, null, 34.00, 2),
    ('arabes', 'Lattafa',       'Asad Zanzibar',             'Masculino', null, null, 15.50, 3),
    ('arabes', 'Lattafa',       'Fakhar',                    'Femenino',  null, null, 28.00, 5),
    ('arabes', 'Lattafa',       'Khamrah Qahwa',             'Unisex',    null, null, 20.00, 1),
    ('arabes', 'Lattafa',       'Yara Tous',                 'Unisex',    null, null, 15.50, 1),
    ('arabes', 'Lattafa',       'Afeer',                     'Masculino', null, null,  0.00, 0),
    ('arabes', 'Rasasi',        'Hawas Ice',                 'Masculino', null, null, 28.00, 2),
    ('arabes', 'Rayhaan',       'Pretty in Pink',            'Femenino',  null, null, 19.00, 3),
    -- Perfumes de diseñador
    ('disenador', 'Bvlgari',            'Man in Black',   'Masculino', null, null,  85.00, 2),
    ('disenador', 'Carolina Herrera',   'La Bomba',       'Femenino',  null, null, 116.00, 1),
    ('disenador', 'Dior',               'Sauvage Parfum', 'Masculino', null, null, 103.50, 2),
    ('disenador', 'Dolce & Gabbana',    'Light Blue',     'Unisex',    null, null,  52.00, 3),
    ('disenador', 'Jean Paul Gaultier', 'Scandal',        'Femenino',  null, null,  74.00, 0),
    ('disenador', 'Montale',            'Arabians Tonka', 'Masculino', null, null, 100.00, 8),
    ('disenador', 'Montale',            'Starry Nights',  'Unisex',    null, null,  95.00, 5),
    ('disenador', 'Paco Rabanne',       'Invictus',       'Masculino', null, null,  54.50, 2),
    -- Victoria's Secret
    ('vs', 'Victoria''s Secret', 'Body splash Bare Vanilla',        null, 'Body splash',    null,    12.50, 28),
    ('vs', 'Victoria''s Secret', 'Body splash Velvet Petals',       null, 'Body splash',    null,    12.50, 11),
    ('vs', 'Victoria''s Secret', 'Body splash Temptation Shimmer',  null, 'Body splash',    null,    14.50, 10),
    ('vs', 'Victoria''s Secret', 'Crema Aqua Kiss',                 null, 'Crema corporal', null,    12.50, 20),
    ('vs', 'Victoria''s Secret', 'Crema Love Spell',                null, 'Crema corporal', null,    14.50,  0),
    ('vs', 'Victoria''s Secret', 'Kit 2 piezas 75 ml',              null, 'Kit de regalo',  '75 ml', 16.00, 16),
    -- Parlantes
    ('parlantes', 'JBL', 'Go Essential 2', null, 'Parlante portátil', null,  55.00, 2),
    ('parlantes', 'JBL', 'Clip 5',         null, 'Parlante portátil', null,  39.60, 2),
    ('parlantes', 'JBL', 'Flip 7',         null, 'Parlante portátil', null,  86.90, 1),
    ('parlantes', 'JBL', 'Charger 6',      null, 'Parlante portátil', null, 125.40, 1),
    ('parlantes', 'JBL', 'Boombox 4',      null, 'Parlante portátil', null, 396.00, 1),
    -- Vapers (ocultos en la web por su categoría)
    ('vapers', 'Elfbar', '40K King',      null, 'Vaper', null, 9.20, 20),
    ('vapers', 'Ignite', 'V150 Pro',      null, 'Vaper', null, 7.70, 20)
;

insert into public.productos (categoria_id, marca, nombre, genero, tipo, presentacion)
select c.id, d.marca, d.nombre, d.genero, d.tipo, d.presentacion
from _seed d
join public.categorias c on c.slug = d.categoria;

-- El trigger ya creó la fila de costos de cada producto.
update public.producto_costos pc
set costo_usd = d.costo
from public.productos p
join _seed d on d.marca = p.marca and d.nombre = p.nombre
where pc.producto_id = p.id;

insert into public.movimientos_stock (producto_id, cantidad, motivo, nota)
select p.id, d.stock, 'carga_inicial', 'Importado de la planilla LISTA DE PRECIOS'
from public.productos p
join _seed d on d.marca = p.marca and d.nombre = p.nombre
where d.stock > 0;

drop table _seed;
