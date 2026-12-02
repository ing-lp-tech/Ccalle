import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { nowForDb } from '../lib/format';
import type { Proveedor, ProveedorInput, TipoProveedor } from '../types';

const SELECT = 'id, codigo, nombre_comercial, tipo_id, telefono, email, direccion, observaciones, deleted_at, created_at, tipo:tipos_proveedor(id, nombre)';

export const keys = {
  proveedores: ['proveedores'] as const,
  papelera: ['proveedores', 'papelera'] as const,
  tipos: ['tipos_proveedor'] as const,
};

// ---------- Lecturas ----------

async function fetchProveedores(enPapelera: boolean): Promise<Proveedor[]> {
  let q = supabase.from('proveedores').select(SELECT);
  q = enPapelera ? q.not('deleted_at', 'is', null).order('deleted_at', { ascending: false }) : q.is('deleted_at', null).order('nombre_comercial');
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as Proveedor[];
}

async function fetchTipos(): Promise<TipoProveedor[]> {
  const { data, error } = await supabase.from('tipos_proveedor').select('id, nombre, created_at').order('nombre');
  if (error) throw error;
  return data ?? [];
}

export const useProveedores = () => useQuery({ queryKey: keys.proveedores, queryFn: () => fetchProveedores(false) });
export const useProveedoresPapelera = () => useQuery({ queryKey: keys.papelera, queryFn: () => fetchProveedores(true) });
export const useTiposProveedor = () => useQuery({ queryKey: keys.tipos, queryFn: fetchTipos, staleTime: 5 * 60_000 });

// ---------- Escrituras ----------

/** Limpia el formulario antes de guardar: textos sin espacios sobrantes y vacíos como NULL. */
function clean(input: ProveedorInput): ProveedorInput {
  const t = (s: string | null) => {
    const v = (s ?? '').trim();
    return v === '' ? null : v;
  };
  return {
    nombre_comercial: input.nombre_comercial.trim(),
    tipo_id: input.tipo_id,
    telefono: t(input.telefono?.replace(/\D+/g, '') ?? null),
    email: t(input.email)?.toLowerCase() ?? null,
    direccion: t(input.direccion),
    observaciones: t(input.observaciones),
  };
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: keys.proveedores });
    // Los lotes del inventario muestran el nombre del proveedor.
    qc.invalidateQueries({ queryKey: ['rollos_tela'] });
    qc.invalidateQueries({ queryKey: ['insumos'] });
  };
}

export function useGuardarProveedor() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: number; input: ProveedorInput }) => {
      const row = clean(input);
      const q = id
        ? supabase.from('proveedores').update(row).eq('id', id)
        : // el código PROV-XXXXXX lo completa la base de datos
          supabase.from('proveedores').insert(row as ProveedorInput & { codigo?: string });
      const { data, error } = await q.select(SELECT).single();
      if (error) throw error;
      return data as unknown as Proveedor;
    },
    onSuccess: invalidate,
  });
}

/** Mueve a la Papelera (deleted_at con fecha) o restaura (deleted_at = NULL). */
export function usePapeleraProveedor() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, enviar }: { id: number; enviar: boolean }) => {
      const { error } = await supabase
        .from('proveedores')
        .update({ deleted_at: enviar ? nowForDb() : null })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useEliminarProveedor() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from('proveedores').delete().eq('id', id).not('deleted_at', 'is', null);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// ---------- Tipos de proveedor ----------

export function useGuardarTipo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, nombre }: { id?: number; nombre: string }) => {
      const row = { nombre: nombre.trim() };
      const q = id ? supabase.from('tipos_proveedor').update(row).eq('id', id) : supabase.from('tipos_proveedor').insert(row);
      const { data, error } = await q.select('id, nombre, created_at').single();
      if (error) throw error;
      return data as TipoProveedor;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.tipos });
      qc.invalidateQueries({ queryKey: keys.proveedores });
    },
  });
}

export function useEliminarTipo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from('tipos_proveedor').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.tipos }),
  });
}
