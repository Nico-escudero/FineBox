-- FineBox Tandil — Storage: bucket público "productos"
-- Ruta de cada foto: {producto_id}/{timestamp}-{nombre}.webp

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Lectura: el bucket es público (getPublicUrl), no hace falta política de SELECT
-- para servir archivos. Solo el admin puede listar.
create policy productos_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and (select public.is_admin()));

create policy productos_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and (select public.is_admin()));

create policy productos_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and (select public.is_admin()))
  with check (bucket_id = 'productos' and (select public.is_admin()));

create policy productos_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and (select public.is_admin()));
