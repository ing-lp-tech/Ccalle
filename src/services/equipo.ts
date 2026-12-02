import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { NivelPermiso, Perfil, Rol } from '../types';

const SELECT_ROL = 'id, nombre, descripcion, es_dueno, created_at, permisos:rol_permisos(modulo, nivel)';
const SELECT_PERFIL = `id, nombre, email, rol_id, activo, created_at, rol:roles(${SELECT_ROL})`;

export const equipoKeys = {
  perfiles: ['perfiles'] as const,
  roles: ['roles'] as const,
};

// ---------- Lecturas ----------

export function useEmpleados() {
  return useQuery({
    queryKey: equipoKeys.perfiles,
    queryFn: async (): Promise<Perfil[]> => {
      const { data, error } = await supabase.from('perfiles').select(SELECT_PERFIL).order('nombre');
      if (error) throw error;
      return (data ?? []) as unknown as Perfil[];
    },
  });
}

export function useRoles() {
  return useQuery({
    queryKey: equipoKeys.roles,
    queryFn: async (): Promise<Rol[]> => {
      const { data, error } = await supabase.from('roles').select(SELECT_ROL).order('es_dueno', { ascending: false }).order('nombre');
      if (error) throw error;
      return (data ?? []) as unknown as Rol[];
    },
  });
}

// ---------- Edge Function "empleados" (crear usuarios necesita la clave secreta) ----------

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();

/** Identificador del proyecto (lgvl…), para armar el enlace al panel de Supabase. */
export const proyectoRef = (() => {
  try {
    return new URL(SUPABASE_URL).hostname.split('.')[0];
  } catch {
    return '';
  }
})();

/**
 * ¿Está lista la función en Supabase?
 *  ok      → publicada y funcionando
 *  falta   → no está publicada
 *  jwt     → publicada pero con "Verify JWT" activado (hay que desactivarlo)
 *  sin_red → no se pudo comprobar
 */
export type EstadoFuncion = 'ok' | 'falta' | 'jwt' | 'sin_red';

async function revisarFuncion(): Promise<EstadoFuncion> {
  // 1) Se prueba igual que al crear un empleado: con la sesión del usuario.
  try {
    const { error } = await supabase.functions.invoke('empleados', { method: 'GET' });
    if (!error) return 'ok';
    if (error instanceof FunctionsHttpError) {
      const status = error.context?.status as number | undefined;
      if (status === 404) return 'falta';
      // 401 acá = Supabase rechazó la sesión antes de llegar a la función ("Verify JWT").
      if (status === 401) return 'jwt';
      return 'ok'; // la función respondió (aunque sea con otro error): está publicada
    }
  } catch {
    // seguimos abajo
  }
  // 2) No se pudo ni llegar (pasa cuando la función no existe: el navegador bloquea la respuesta).
  //    Un GET simple, sin encabezados, sí deja leer si es un 404.
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/empleados`, { method: 'GET', cache: 'no-store' });
    return r.status === 404 ? 'falta' : 'sin_red';
  } catch {
    return 'sin_red';
  }
}

export const useFuncionEmpleados = () => useQuery({ queryKey: ['funcion_empleados'], queryFn: revisarFuncion, staleTime: 30_000, retry: 0 });

const MENSAJES: Record<Exclude<EstadoFuncion, 'ok'>, string> = {
  falta: 'Falta publicar la función "empleados" en Supabase. Seguí los pasos que aparecen arriba en Equipo.',
  jwt: 'La función "empleados" tiene activado "Verify JWT". Desactivalo en Supabase (Edge Functions → empleados → Details).',
  sin_red: 'No se pudo conectar con Supabase. Revisá internet.',
};

async function llamarFuncion(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('empleados', { body });
  if (!error) return data;
  if (error instanceof FunctionsHttpError) {
    const status = error.context?.status as number | undefined;
    const b = await error.context.json().catch(() => null);
    if (status === 404) throw new Error(MENSAJES.falta);
    if (status === 401 && /jwt/i.test(`${b?.message ?? ''} ${b?.msg ?? ''}`)) throw new Error(MENSAJES.jwt);
    throw new Error(b?.error ?? b?.message ?? `La función respondió con error ${status ?? ''}.`);
  }
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) {
    // El navegador no deja ver el motivo: se pregunta aparte para dar el mensaje justo.
    const estado = await revisarFuncion();
    throw new Error(estado === 'ok' ? 'La función "empleados" no respondió. Probá de nuevo en un momento.' : MENSAJES[estado]);
  }
  throw error;
}

function useInvalidarEquipo() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: equipoKeys.perfiles });
    qc.invalidateQueries({ queryKey: equipoKeys.roles });
    qc.invalidateQueries({ queryKey: ['mi_perfil'] });
  };
}

export interface NuevoEmpleado {
  nombre: string;
  email: string;
  password: string;
  rol_id: number;
}

export function useCrearEmpleado() {
  const invalidar = useInvalidarEquipo();
  return useMutation({
    mutationFn: (e: NuevoEmpleado) => llamarFuncion({ accion: 'crear', ...e, nombre: e.nombre.trim(), email: e.email.trim().toLowerCase() }),
    onSuccess: invalidar,
  });
}

export function useCambiarPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => llamarFuncion({ accion: 'cambiar_password', id, password }),
  });
}

export function useEliminarEmpleado() {
  const invalidar = useInvalidarEquipo();
  return useMutation({
    mutationFn: (id: string) => llamarFuncion({ accion: 'eliminar', id }),
    onSuccess: invalidar,
  });
}

// ---------- Cambios que hace el dueño directo en la base (la seguridad lo controla) ----------

export function useActualizarEmpleado() {
  const invalidar = useInvalidarEquipo();
  return useMutation({
    mutationFn: async ({ id, cambios }: { id: string; cambios: Partial<Pick<Perfil, 'nombre' | 'rol_id' | 'activo'>> }) => {
      const row = cambios.nombre !== undefined ? { ...cambios, nombre: cambios.nombre.trim() } : cambios;
      const { error } = await supabase.from('perfiles').update(row).eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

export function useGuardarRol() {
  const invalidar = useInvalidarEquipo();
  return useMutation({
    mutationFn: async ({ id, nombre, descripcion, permisos }: { id?: number; nombre: string; descripcion: string; permisos: Record<string, NivelPermiso> }) => {
      const { data, error } = await supabase.rpc('guardar_rol', { p_id: id ?? null, p_nombre: nombre, p_descripcion: descripcion, p_permisos: permisos });
      if (error) throw error;
      return data as number;
    },
    onSuccess: invalidar,
  });
}

export function useEliminarRol() {
  const invalidar = useInvalidarEquipo();
  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase.from('roles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidar,
  });
}

/** Contraseña inicial fácil de dictar: sin letras que se confunden. */
export function generarPassword() {
  const letras = 'abcdefghjkmnpqrstuvwxyz';
  const nums = '23456789';
  const r = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const parte = () => Array.from({ length: 4 }, () => r(letras)).join('');
  return `${parte()}-${parte()}-${r(nums)}${r(nums)}`;
}
