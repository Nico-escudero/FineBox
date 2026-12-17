-- Campos de la ficha técnica por categoría, editables desde Ajustes.
-- Cada elemento: { "key": "notas_salida", "label": "Notas de salida", "placeholder": "Ej.: bergamota" }.
-- "key" es la clave en productos.ficha_tecnica y no cambia aunque se renombre la etiqueta.

alter table public.categorias
  add column if not exists campos jsonb not null default '[]'::jsonb;

alter table public.categorias
  drop constraint if exists categorias_campos_array;
alter table public.categorias
  add constraint categorias_campos_array check (jsonb_typeof(campos) = 'array');

-- Lo que antes estaba fijo en el código del panel.
update public.categorias set campos = '[
  {"key":"notas_salida","label":"Notas de salida","placeholder":"Ej.: bergamota, pimienta rosa"},
  {"key":"notas_corazon","label":"Notas de corazón","placeholder":"Ej.: lavanda, jazmín"},
  {"key":"notas_fondo","label":"Notas de fondo","placeholder":"Ej.: vainilla, ámbar"},
  {"key":"familia_olfativa","label":"Familia olfativa","placeholder":"Ej.: Oriental especiada"}
]'::jsonb where slug in ('arabes', 'disenador') and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"aroma","label":"Aroma","placeholder":"Ej.: vainilla y sándalo"}
]'::jsonb where slug = 'vs' and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"capacidad","label":"Capacidad","placeholder":"Ej.: 128 GB"},
  {"key":"color","label":"Color","placeholder":"Ej.: Negro espacial"},
  {"key":"condicion","label":"Condición","placeholder":"Ej.: Nuevo sellado"},
  {"key":"garantia","label":"Garantía","placeholder":"Ej.: 12 meses"}
]'::jsonb where slug = 'celulares' and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"bateria","label":"Batería","placeholder":"Ej.: hasta 12 h"},
  {"key":"resistencia_agua","label":"Resistencia al agua","placeholder":"Ej.: IP67"},
  {"key":"conectividad","label":"Conectividad","placeholder":"Ej.: Bluetooth 5.3"}
]'::jsonb where slug = 'parlantes' and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"chip","label":"Chip","placeholder":"Ej.: Apple M3"},
  {"key":"memoria","label":"Memoria","placeholder":"Ej.: 16 GB"},
  {"key":"almacenamiento","label":"Almacenamiento","placeholder":"Ej.: 512 GB SSD"},
  {"key":"pantalla","label":"Pantalla","placeholder":"Ej.: 13,6\" Liquid Retina"}
]'::jsonb where slug = 'computadoras' and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"sabor","label":"Sabor","placeholder":"Ej.: Sandía ice"},
  {"key":"caladas","label":"Caladas","placeholder":"Ej.: 40.000"},
  {"key":"bateria","label":"Batería","placeholder":"Ej.: Recargable USB-C"}
]'::jsonb where slug = 'vapers' and campos = '[]'::jsonb;

-- Nuevas: arrancan con una base que se puede cambiar desde Ajustes.
update public.categorias set campos = '[
  {"key":"compatibilidad","label":"Compatibilidad","placeholder":"Ej.: iPhone 12 en adelante"},
  {"key":"conector","label":"Conector","placeholder":"Ej.: USB-C"},
  {"key":"color","label":"Color","placeholder":"Ej.: Blanco"}
]'::jsonb where slug = 'accesorios' and campos = '[]'::jsonb;

update public.categorias set campos = '[
  {"key":"forma","label":"Forma","placeholder":"Ej.: Aviador"},
  {"key":"color_marco","label":"Color del marco","placeholder":"Ej.: Dorado"},
  {"key":"lente","label":"Lente","placeholder":"Ej.: Polarizado, verde"},
  {"key":"proteccion_uv","label":"Protección UV","placeholder":"Ej.: UV400"}
]'::jsonb where slug = 'anteojos-de-sol' and campos = '[]'::jsonb;
