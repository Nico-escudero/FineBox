-- FineBox Tandil — dólar blue automático
-- La base consulta DolarApi cada 15 minutos y guarda el blue venta en
-- configuracion_precios. Así los precios de la web siguen al dólar aunque
-- nadie abra el panel. El panel lo sigue actualizando también cuando está abierto.

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

create or replace function public.actualizar_dolar_blue()
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  r extensions.http_response;
  venta numeric;
  actual numeric;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '8000');
  r := extensions.http_get('https://dolarapi.com/v1/dolares/blue');
  if r.status <> 200 then
    raise warning 'DolarApi respondió %', r.status;
    return null;
  end if;

  venta := (r.content::jsonb ->> 'venta')::numeric;
  select c.dolar_blue_venta into actual from public.configuracion_precios c where c.id;

  -- Dato raro (vacío, cero o un salto de más del 50 %): se deja el anterior.
  if venta is null or venta <= 0
     or (actual > 0 and abs(venta - actual) / actual > 0.5) then
    raise warning 'Dólar descartado: % (actual %)', venta, actual;
    return null;
  end if;

  if venta is distinct from actual then
    update public.configuracion_precios set dolar_blue_venta = venta where id;
  end if;
  return venta;
exception when others then
  raise warning 'No se pudo actualizar el dólar: %', sqlerrm;
  return null;
end;
$$;

-- Solo la corre el cron (rol postgres): nadie la llama desde la API.
revoke all on function public.actualizar_dolar_blue() from public, anon, authenticated;

select cron.schedule('dolar-blue', '*/15 * * * *', $$select public.actualizar_dolar_blue()$$);
