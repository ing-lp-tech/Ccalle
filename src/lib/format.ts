// Las columnas son "timestamp" (sin zona horaria) y Supabase las guarda en UTC:
// se leen como UTC y se muestran en la hora local.
export function parseDbDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  const d = new Date(hasZone ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Fecha actual en UTC sin zona, para guardar en columnas "timestamp". */
export const nowForDb = () => new Date().toISOString().replace('Z', '');

const dateFmt = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function formatDate(value: string | null | undefined): string {
  const d = parseDbDate(value);
  return d ? dateFmt.format(d) : '—'; // 08/11/2026
}

/** "Hoy", "Ayer", "hace 5 días" o la fecha. */
export function formatRelative(value: string | null | undefined): string {
  const d = parseDbDate(value);
  if (!d) return '—';
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(d)) / 86_400_000);
  if (days <= 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7) return `hace ${days} días`;
  return formatDate(value);
}

/** 5491160454366 → +54 9 11 6045-4366 (solo para mostrar; se guarda sin formato). */
export function formatPhone(digits: string | null | undefined): string {
  if (!digits) return '—';
  const m = digits.match(/^54(9?)(11|\d{3,4})(\d{3,4})(\d{4})$/);
  if (m) return `+54 ${m[1] ? '9 ' : ''}${m[2]} ${m[3]}-${m[4]}`;
  return `+${digits}`;
}

export const onlyDigits = (s: string) => s.replace(/\D+/g, '');

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export const plural = (n: number, one: string, many: string) => `${n.toLocaleString('es-AR')} ${n === 1 ? one : many}`;

/**
 * Lee un número escrito a mano: "12,5", "12.5", "1.200" (miles) o "1.200,50".
 * Devuelve null si está vacío y NaN si no es un número.
 */
export function parseDecimal(s: string): number | null {
  const v = s.trim().replace(/\s+/g, '');
  if (!v) return null;
  let norm = v;
  if (v.includes(',')) norm = v.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(v)) norm = v.replace(/\./g, '');
  const n = Number(norm);
  return Number.isFinite(n) ? n : NaN;
}

/** Deja escribir solo dígitos, punto y coma. */
export const decimalChars = (s: string) => s.replace(/[^\d.,]/g, '');

/** Número guardado → texto para un campo (con coma decimal). */
export const numToInput = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

export const formatNum = (n: number, maxDecimals = 2) =>
  new Intl.NumberFormat('es-AR', { maximumFractionDigits: maxDecimals }).format(n);

export const formatMoney = (n: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
