import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { nowForDb } from '../lib/format';
import type { Insumo, RolloTela, TipoInsumo, TipoInventarioInput, TipoTela } from '../types';
import type { Cotizacion } from './cotizacion';

export type Clase = 'tela' | 'insumo';

const TABLAS = {
  tela: { tipos: 'tipos_tela', lotes: 'lotes_tela', items: 'rollos_tela' },
  insumo: { tipos: 'tipos_insumo', lotes: 'lotes_insumo', items: 'insumos' },
} as const;

const LOTE_TELA = 'id, tipo_tela_id, proveedor_id, costo_metro, ancho_cm, cotizacion_usd, cotizacion_fuente, costo_metro_usd, created_at, tipo:tipos_tela(id, nombre, composicion, onzas), proveedor:proveedores(id, nombre_comercial)';
const ROLLO = `id, codigo, lote_id, color, metros, kg, metros_disponible, kg_disponible, deleted_at, created_at, lote:lotes_tela!inner(${LOTE_TELA})`;

const LOTE_INSUMO = 'id, tipo_insumo_id, proveedor_id, unidad, costo_unitario, cotizacion_usd, cotizacion_fuente, costo_unitario_usd, created_at, tipo:tipos_insumo(id, nombre, composicion), proveedor:proveedores(id, nombre_comercial)';
const INSUMO = `id, codigo, lote_id, detalle, cantidad, cantidad_disponible, deleted_at, created_at, lote:lotes_insumo!inner(${LOTE_INSUMO})`;

export const invKeys = {
  tipos: (c: Clase) => [TABLAS[c].tipos] as const,
  items: (c: Clase) => [TABLAS[c].items] as const,
  papelera: (c: Clase) => [TABLAS[c].items, 'papelera'] as const,
};

// Postgres "numeric" puede llegar como texto: siempre lo pasamos a número.
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function mapRollo(r: RolloTela): RolloTela {
  return {
    ...r,
    metros: num(r.metros),
    kg: num(r.kg),
    metros_disponible: num(r.metros_disponible),
    kg_disponible: num(r.kg_disponible),
    lote: { ...r.lote, costo_metro: num(r.lote.costo_metro), ancho_cm: numOrNull(r.lote.ancho_cm), cotizacion_usd: numOrNull(r.lote.cotizacion_usd), costo_metro_usd: numOrNull(r.lote.costo_metro_usd), tipo: r.lote.tipo ? { ...r.lote.tipo, onzas: numOrNull(r.lote.tipo.onzas) } : null },
  };
}

function mapInsumo(i: Insumo): Insumo {
  return {
    ...i,
    cantidad: num(i.cantidad),
    cantidad_disponible: num(i.cantidad_disponible),
    lote: { ...i.lote, costo_unitario: num(i.lote.costo_unitario), cotizacion_usd: numOrNull(i.lote.cotizacion_usd), costo_unitario_usd: numOrNull(i.lote.costo_unitario_usd) },
  };
}

// ---------- Lecturas ----------

async function fetchItems<T>(clase: Clase, enPapelera: boolean): Promise<T[]> {
  const sel: string = clase === 'tela' ? ROLLO : INSUMO;
  let q = supabase.from(TABLAS[clase].items).select(sel);
  q = enPapelera ? q.not('deleted_at', 'is', null).order('deleted_at', { ascending: false }) : q.is('deleted_at', null).order('created_at', { ascending: false }).order('id');
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as unknown[];
  return (clase === 'tela' ? rows.map((r) => mapRollo(r as RolloTela)) : rows.map((r) => mapInsumo(r as Insumo))) as T[];
}

export const useRollos = () => useQuery({ queryKey: invKeys.items('tela'), queryFn: () => fetchItems<RolloTela>('tela', false) });
export const useRollosPapelera = () => useQuery({ queryKey: invKeys.papelera('tela'), queryFn: () => fetchItems<RolloTela>('tela', true) });
export const useInsumos = () => useQuery({ queryKey: invKeys.items('insumo'), queryFn: () => fetchItems<Insumo>('insumo', false) });
export const useInsumosPapelera = () => useQuery({ queryKey: invKeys.papelera('insumo'), queryFn: () => fetchItems<Insumo>('insumo', true) });

export function useTiposTela() {
  return useQuery({
    queryKey: invKeys.tipos('tela'),
    queryFn: async (): Promise<TipoTela[]> => {
      const { data, error } = await supabase.from('tipos_tela').select('id, nombre, composicion, onzas, created_at').order('nombre');
      if (error) throw error;
      return (data ?? []).map((t) => ({ ...t, onzas: numOrNull(t.onzas) }));
    },
    staleTime: 5 * 60_000,
  });
}

export function useTiposInsumo() {
  return useQuery({
    queryKey: invKeys.tipos('insumo'),
    queryFn: async (): Promise<TipoInsumo[]> => {
      const { data, error } = await supabase.from('tipos_insumo').select('id, nombre, composicion, created_at').order('nombre');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

// ---------- Tipos ----------

const textoONull = (s: string | null | undefined) => {
  const v = (s ?? '').trim();
  return v === '' ? null : v;
};

export function useGuardarTipoInventario(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: number; input: TipoInventarioInput }) => {
      const row: Record<string, unknown> = { nombre: input.nombre.trim(), composicion: textoONull(input.composicion) };
      if (clase === 'tela') row.onzas = input.onzas ?? null;
      const tabla = TABLAS[clase].tipos;
      const cols = clase === 'tela' ? 'id, nombre, composicion, onzas, created_at' : 'id, nombre, composicion, created_at';
      const q = id ? supabase.from(tabla).update(row).eq('id', id) : supabase.from(tabla).insert(row);
      const { data, error } = await q.select(cols).single();
      if (error) throw error;
      return data as unknown as TipoTela | TipoInsumo;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: invKeys.tipos(clase) });
      qc.invalidateQueries({ queryKey: invKeys.items(clase) });
    },
  });
}

export function useEliminarTipoInventario(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from(TABLAS[clase].tipos).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.tipos(clase) }),
  });
}

// ---------- Ingresos ----------

export interface IngresoRollos {
  tipo_tela_id: number;
  proveedor_id: number | null;
  costo_metro: number;
  ancho_cm: number | null;
  rollos: { color: string; metros: number; kg: number }[];
  cotizacion: Cotizacion | null;
}

export interface IngresoInsumos {
  tipo_insumo_id: number;
  proveedor_id: number | null;
  unidad: string;
  costo_unitario: number;
  items: { detalle: string | null; cantidad: number }[];
  cotizacion: Cotizacion | null;
}

export function useIngresarRollos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (i: IngresoRollos) => {
      const { data, error } = await supabase.rpc('ingresar_rollos', {
        p_tipo_tela_id: i.tipo_tela_id,
        p_proveedor_id: i.proveedor_id,
        p_costo_metro: i.costo_metro,
        p_ancho_cm: i.ancho_cm,
        p_rollos: i.rollos.map((r) => ({ color: r.color.trim(), metros: r.metros, kg: r.kg })),
        p_cotizacion_usd: i.cotizacion?.venta ?? null,
        p_cotizacion_fuente: i.cotizacion?.fuente ?? null,
      });
      if (error) throw error;
      return data as number;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items('tela') }),
  });
}

export function useIngresarInsumos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (i: IngresoInsumos) => {
      const { data, error } = await supabase.rpc('ingresar_insumos', {
        p_tipo_insumo_id: i.tipo_insumo_id,
        p_proveedor_id: i.proveedor_id,
        p_unidad: i.unidad,
        p_costo_unitario: i.costo_unitario,
        p_items: i.items.map((r) => ({ detalle: textoONull(r.detalle), cantidad: r.cantidad })),
        p_cotizacion_usd: i.cotizacion?.venta ?? null,
        p_cotizacion_fuente: i.cotizacion?.fuente ?? null,
      });
      if (error) throw error;
      return data as number;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items('insumo') }),
  });
}

// ---------- Edición de filas y lotes ----------

export type RolloInput = Pick<RolloTela, 'color' | 'metros' | 'kg' | 'metros_disponible' | 'kg_disponible'>;
export type InsumoInput = Pick<Insumo, 'detalle' | 'cantidad' | 'cantidad_disponible'>;
export type LoteTelaInput = { tipo_tela_id: number; proveedor_id: number | null; costo_metro: number; ancho_cm: number | null };
export type LoteInsumoInput = { tipo_insumo_id: number; proveedor_id: number | null; unidad: string; costo_unitario: number };

export function useActualizarItem(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: RolloInput | InsumoInput }) => {
      const row = 'color' in input ? { ...input, color: input.color.trim() } : { ...input, detalle: textoONull(input.detalle) };
      const { error } = await supabase.from(TABLAS[clase].items).update(row).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items(clase) }),
  });
}

export function useActualizarLote(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: number; input: LoteTelaInput | LoteInsumoInput }) => {
      const { error } = await supabase.from(TABLAS[clase].lotes).update(input).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items(clase) }),
  });
}

/** Mueve a la Papelera (deleted_at con fecha) o restaura (deleted_at = NULL). */
export function usePapeleraItem(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enviar }: { id: number; enviar: boolean }) => {
      const { error } = await supabase
        .from(TABLAS[clase].items)
        .update({ deleted_at: enviar ? nowForDb() : null })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items(clase) }),
  });
}

export function useEliminarItem(clase: Clase) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from(TABLAS[clase].items).delete().eq('id', id).not('deleted_at', 'is', null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: invKeys.items(clase) }),
  });
}
