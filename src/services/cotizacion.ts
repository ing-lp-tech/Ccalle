import { useQuery } from '@tanstack/react-query';

export interface Cotizacion {
  /** Pesos por US$ 1 (dólar blue, venta). */
  venta: number;
  /** Hora de la última actualización según la fuente. */
  fecha: Date | null;
  fuente: 'dolarapi.com' | 'bluelytics.com.ar';
}

async function conTimeout(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const valida = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Dólar blue (venta): DolarApi y, si no responde, Bluelytics. */
export async function obtenerDolarBlue(): Promise<Cotizacion> {
  try {
    const d = (await conTimeout('https://dolarapi.com/v1/dolares/blue')) as { venta?: number; fechaActualizacion?: string };
    if (valida(d.venta)) return { venta: d.venta, fecha: d.fechaActualizacion ? new Date(d.fechaActualizacion) : null, fuente: 'dolarapi.com' };
  } catch {
    // probamos con la otra fuente
  }
  const b = (await conTimeout('https://api.bluelytics.com.ar/v2/latest')) as { blue?: { value_sell?: number }; last_update?: string };
  if (valida(b.blue?.value_sell)) return { venta: b.blue.value_sell, fecha: b.last_update ? new Date(b.last_update) : null, fuente: 'bluelytics.com.ar' };
  throw new Error('No se pudo obtener la cotización del dólar blue.');
}

export const useDolarBlue = (enabled = true) =>
  useQuery({ queryKey: ['dolar_blue'], queryFn: obtenerDolarBlue, staleTime: 10 * 60_000, retry: 1, enabled });

export const formatUsd = (n: number) =>
  `US$ ${new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 1 ? 4 : 2 }).format(n)}`;
