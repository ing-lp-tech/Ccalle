import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { normalize } from '../../lib/format';
import type { Insumo, Proveedor, RolloTela } from '../../types';

// ---------------------------------------------------------------------
// Estado de un rollo o insumo según lo que queda disponible.
// ---------------------------------------------------------------------
export type Estado = 'disponible' | 'usado' | 'agotado';

export const ESTADOS: { key: Estado; label: string }[] = [
  { key: 'disponible', label: 'Disponible' },
  { key: 'usado', label: 'Usado' },
  { key: 'agotado', label: 'Agotado' },
];

export function estadoRollo(r: Pick<RolloTela, 'metros' | 'kg' | 'metros_disponible' | 'kg_disponible'>): Estado {
  if (r.metros_disponible <= 0 && r.kg_disponible <= 0) return 'agotado';
  if (r.metros_disponible < r.metros || r.kg_disponible < r.kg) return 'usado';
  return 'disponible';
}

export function estadoInsumo(i: Pick<Insumo, 'cantidad' | 'cantidad_disponible'>): Estado {
  if (i.cantidad_disponible <= 0) return 'agotado';
  if (i.cantidad_disponible < i.cantidad) return 'usado';
  return 'disponible';
}

const ESTADO_CLASES: Record<Estado, string> = {
  disponible: 'bg-positive-bg text-positive',
  usado: 'bg-warning-bg text-warning',
  agotado: 'bg-raised text-faint',
};

export function EstadoPill({ estado }: { estado: Estado }) {
  return (
    <span className={clsx('inline-flex h-[22px] flex-none items-center whitespace-nowrap rounded-chip px-2 text-xs font-medium', ESTADO_CLASES[estado])}>
      {ESTADOS.find((e) => e.key === estado)?.label}
    </span>
  );
}

// ---------------------------------------------------------------------
// Prefijo del código (igual que en la base): "Gabardina" → GAB.
// ---------------------------------------------------------------------
export function prefijo(nombre: string | undefined, defecto: string) {
  const p = normalize(nombre ?? '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3);
  return p || defecto;
}

/** "100% algodón · 8 oz" */
export function detalleTipo(t: { composicion: string | null; onzas?: number | null } | null | undefined) {
  if (!t) return '';
  return [t.composicion, t.onzas ? `${String(t.onzas).replace('.', ',')} oz` : null].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------------
// Proveedores agrupados por tipo, con los más probables primero.
// ---------------------------------------------------------------------
export function ProveedorOptions({ proveedores, preferir }: { proveedores: Proveedor[]; preferir: RegExp }) {
  const grupos = new Map<string, Proveedor[]>();
  proveedores.forEach((p) => {
    const k = p.tipo?.nombre ?? 'Otros';
    grupos.set(k, [...(grupos.get(k) ?? []), p]);
  });
  const orden = [...grupos.keys()].sort((a, b) => {
    const pa = preferir.test(normalize(a)) ? 0 : 1;
    const pb = preferir.test(normalize(b)) ? 0 : 1;
    return pa - pb || a.localeCompare(b);
  });
  return (
    <>
      {orden.map((g) => (
        <optgroup key={g} label={g}>
          {grupos.get(g)!.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre_comercial}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

export const UNIDADES = ['unidades', 'metros', 'kilos', 'conos', 'rollos', 'paquetes', 'cajas', 'pares'];

// ---------------------------------------------------------------------
// Pestañas Telas / Insumos
// ---------------------------------------------------------------------
export function PestanasInventario({ telas, insumos }: { telas?: number; insumos?: number }) {
  const tab = (to: string, label: string, n?: number) => (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        clsx(
          'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[5px] px-4 text-sm transition-colors duration-150 sm:flex-none mouse:h-9',
          isActive ? 'bg-active font-medium text-ink' : 'text-muted hover:text-ink',
        )
      }
    >
      {label}
      {n !== undefined && <span className="num text-xs text-faint">{n}</span>}
    </NavLink>
  );
  return (
    <nav aria-label="Inventario" className="flex rounded-control border border-border bg-surface p-[3px] sm:self-start">
      {tab('/inventario', 'Telas (rollos)', telas)}
      {tab('/inventario/insumos', 'Insumos', insumos)}
    </nav>
  );
}
