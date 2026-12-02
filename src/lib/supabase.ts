import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** true cuando el archivo .env tiene la URL y la clave pública de Supabase. */
export const isSupabaseConfigured = /^https:\/\/\S+/.test(url) && key.length > 20;

// Si faltan las claves la app muestra la pantalla de configuración y nunca usa este cliente.
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? url : 'https://sin-configurar.supabase.co',
  isSupabaseConfigured ? key : 'sin-configurar',
  { auth: { persistSession: true, autoRefreshToken: true } },
);

/** Convierte un error de Supabase/Postgres en un mensaje que se entiende. */
export function errorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string; details?: string } | null;
  if (!e) return 'Ocurrió un error inesperado.';
  switch (e.code) {
    case '23503':
      return 'No se puede borrar: hay registros que lo usan.';
    case '23505':
      return 'Ya existe un registro con ese nombre.';
    case '23514':
      return 'Algún dato no tiene el formato correcto.';
    case '42P01':
    case '42883':
    case '42703':
    case 'PGRST202':
    case 'PGRST205':
      return 'Falta crear las tablas en Supabase. Ejecutá los scripts de la carpeta supabase/ (01, 02, 03…) en el SQL Editor.';
    case '42501':
      return 'No tenés permiso para hacer esto.';
  }
  if (e.message?.includes('Failed to fetch')) return 'Sin conexión con Supabase. Revisá internet.';
  if (e.message === 'Invalid login credentials') return 'Email o contraseña incorrectos.';
  if (e.message === 'Email not confirmed') return 'El email todavía no fue confirmado.';
  return e.message || 'Ocurrió un error inesperado.';
}
