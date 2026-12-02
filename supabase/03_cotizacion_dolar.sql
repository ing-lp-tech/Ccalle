-- =====================================================================
-- Ccalle Fábrica · 03 · Costos en dólares (dólar blue, venta)
-- Requiere haber ejecutado antes 01 y 02.
-- Ejecutar en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez sin romper nada.
--
-- Al ingresar un lote, la app consulta la cotización del dólar blue (venta)
-- y la guarda junto con el lote. El costo en dólares se calcula solo:
--   costo en USD = costo en $ / cotización
-- Si después se corrige el costo en pesos, el valor en dólares se recalcula
-- con la cotización del día del ingreso (no con la de hoy).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Lotes de tela
-- ---------------------------------------------------------------------
alter table public.lotes_tela add column if not exists cotizacion_usd numeric(12,2);
alter table public.lotes_tela add column if not exists cotizacion_fuente varchar(30);
alter table public.lotes_tela add column if not exists costo_metro_usd numeric(14,4)
  generated always as (case when cotizacion_usd > 0 then round(costo_metro / cotizacion_usd, 4) end) stored;

alter table public.lotes_tela drop constraint if exists lotes_tela_cotizacion_positiva;
alter table public.lotes_tela add constraint lotes_tela_cotizacion_positiva check (cotizacion_usd is null or cotizacion_usd > 0);

comment on column public.lotes_tela.cotizacion_usd    is 'Dólar blue (venta) del día del ingreso, en $ por US$ 1';
comment on column public.lotes_tela.cotizacion_fuente is 'De dónde salió la cotización, ej: dolarapi.com';
comment on column public.lotes_tela.costo_metro_usd   is 'Costo en US$ por metro = costo_metro / cotizacion_usd (automático)';

-- ---------------------------------------------------------------------
-- Lotes de insumo
-- ---------------------------------------------------------------------
alter table public.lotes_insumo add column if not exists cotizacion_usd numeric(12,2);
alter table public.lotes_insumo add column if not exists cotizacion_fuente varchar(30);
alter table public.lotes_insumo add column if not exists costo_unitario_usd numeric(14,4)
  generated always as (case when cotizacion_usd > 0 then round(costo_unitario / cotizacion_usd, 4) end) stored;

alter table public.lotes_insumo drop constraint if exists lotes_insumo_cotizacion_positiva;
alter table public.lotes_insumo add constraint lotes_insumo_cotizacion_positiva check (cotizacion_usd is null or cotizacion_usd > 0);

comment on column public.lotes_insumo.cotizacion_usd     is 'Dólar blue (venta) del día del ingreso, en $ por US$ 1';
comment on column public.lotes_insumo.cotizacion_fuente  is 'De dónde salió la cotización, ej: dolarapi.com';
comment on column public.lotes_insumo.costo_unitario_usd is 'Costo en US$ por unidad = costo_unitario / cotizacion_usd (automático)';

-- ---------------------------------------------------------------------
-- Ingreso masivo: ahora recibe también la cotización.
-- (Se borra la versión anterior para que no queden dos funciones con el mismo nombre.)
-- ---------------------------------------------------------------------
drop function if exists public.ingresar_rollos(bigint, bigint, numeric, numeric, jsonb);
drop function if exists public.ingresar_insumos(bigint, bigint, text, numeric, jsonb);

create or replace function public.ingresar_rollos(
  p_tipo_tela_id       bigint,
  p_proveedor_id       bigint,
  p_costo_metro        numeric,
  p_ancho_cm           numeric,
  p_rollos             jsonb,   -- [{"color":"Azul","metros":50,"kg":12.5}, ...]
  p_cotizacion_usd     numeric default null,
  p_cotizacion_fuente  text default null
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_lote bigint;
begin
  if p_rollos is null or jsonb_typeof(p_rollos) <> 'array' or jsonb_array_length(p_rollos) = 0 then
    raise exception 'Agregá al menos un rollo.';
  end if;

  insert into lotes_tela (tipo_tela_id, proveedor_id, costo_metro, ancho_cm, cotizacion_usd, cotizacion_fuente)
  values (p_tipo_tela_id, p_proveedor_id, coalesce(p_costo_metro, 0), p_ancho_cm, p_cotizacion_usd, p_cotizacion_fuente)
  returning id into v_lote;

  insert into rollos_tela (lote_id, color, metros, kg)
  select v_lote,
         r->>'color',
         coalesce((r->>'metros')::numeric, 0),
         coalesce((r->>'kg')::numeric, 0)
  from jsonb_array_elements(p_rollos) with ordinality as x(r, n)
  order by n;

  return v_lote;
end;
$$;

create or replace function public.ingresar_insumos(
  p_tipo_insumo_id     bigint,
  p_proveedor_id       bigint,
  p_unidad             text,
  p_costo_unitario     numeric,
  p_items              jsonb,   -- [{"detalle":"Negro 15mm","cantidad":500}, ...]
  p_cotizacion_usd     numeric default null,
  p_cotizacion_fuente  text default null
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_lote bigint;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agregá al menos una fila.';
  end if;

  insert into lotes_insumo (tipo_insumo_id, proveedor_id, unidad, costo_unitario, cotizacion_usd, cotizacion_fuente)
  values (p_tipo_insumo_id, p_proveedor_id, coalesce(nullif(btrim(p_unidad), ''), 'unidades'), coalesce(p_costo_unitario, 0), p_cotizacion_usd, p_cotizacion_fuente)
  returning id into v_lote;

  insert into insumos (lote_id, detalle, cantidad)
  select v_lote,
         i->>'detalle',
         (i->>'cantidad')::numeric
  from jsonb_array_elements(p_items) with ordinality as x(i, n)
  order by n;

  return v_lote;
end;
$$;

revoke execute on function public.ingresar_rollos(bigint, bigint, numeric, numeric, jsonb, numeric, text) from public, anon;
revoke execute on function public.ingresar_insumos(bigint, bigint, text, numeric, jsonb, numeric, text) from public, anon;
grant execute on function public.ingresar_rollos(bigint, bigint, numeric, numeric, jsonb, numeric, text) to authenticated;
grant execute on function public.ingresar_insumos(bigint, bigint, text, numeric, jsonb, numeric, text) to authenticated;

-- Para que la API de Supabase vea las columnas y funciones nuevas enseguida.
notify pgrst, 'reload schema';
