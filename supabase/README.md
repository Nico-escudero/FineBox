# Supabase — FineBox Tandil

Proyecto: `finebox-tandil` (ref `cqdhgtiajawfthmdlczl`, región sa-east-1).

## Migraciones

En orden, dentro de `migrations/`:

1. `..._esquema.sql`: tablas, `is_admin()`, triggers (updated_at, costos automáticos, movimientos → stock) y la RPC `aplicar_pasador_global`.
2. `..._vistas.sql`: `lista_precios`, `catalogo_publico` y `resumen_admin` (todas con `security_invoker`).
3. `..._seguridad.sql`: RLS en todas las tablas y privilegios por columna.
4. `..._storage.sql`: bucket `productos` y sus políticas.
5. `..._datos_iniciales.sql`: productos de la planilla. El stock entra como movimientos `carga_inicial`.

Para aplicarlas en otro proyecto:

```bash
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase gen types typescript --project-id <ref> > src/app/core/supabase.types.ts
```

## Dar acceso de admin

1. Creá el usuario en Supabase: Authentication › Users › Add user, con mail y contraseña, y marcá "Auto confirm".
2. En el SQL Editor:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'tu-mail@ejemplo.com';
```

Los admins solo se agregan desde el SQL Editor. El cliente no puede escribir en `admins`.

## Resumen de seguridad

| Objeto | anon (sitio) | authenticated no admin | admin |
|---|---|---|---|
| categorias | lee las visibles | lee las visibles | todo |
| productos | lee los visibles, **sin la columna stock** | lee los visibles | todo, pero el stock solo cambia vía movimientos |
| producto_fotos | lee las de productos visibles | ídem | todo |
| producto_costos | sin permiso | 0 filas | todo |
| configuracion_precios | sin permiso | 0 filas | todo |
| movimientos_stock | sin permiso | 0 filas | lee e inserta (no edita ni borra) |
| admins | sin permiso | 0 filas | lee |
| catalogo_publico | lee (estado_stock, nunca stock, costos ni precios) | ídem | ídem |
| lista_precios / resumen_admin | sin permiso | 0 filas / ceros | todo |
| Storage `productos` | lectura pública por URL | sin escritura | sube, edita y borra |

- `stock` solo cambia con un insert en `movimientos_stock`. El trigger valida que no quede negativo.
- `estado_stock` es una columna generada. Así el público ve el estado sin leer el stock.
- Si agregás una columna a `productos`, hacé `grant select (columna)` a `anon` para que el sitio la vea.
- La `service_role` key nunca va en el frontend.
