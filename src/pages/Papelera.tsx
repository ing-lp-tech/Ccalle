import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { ArchiveRestore, Trash2 } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button, ConfirmDialog, ErrorBlock, PageHeader, Panel, Skeleton } from '../components/ui';
import { errorMessage } from '../lib/supabase';
import { formatNum, formatRelative, plural } from '../lib/format';
import { useEliminarProveedor, usePapeleraProveedor, useProveedoresPapelera } from '../services/proveedores';
import { usePermisos } from '../hooks/usePermisos';
import { useEliminarItem, useInsumosPapelera, usePapeleraItem, useRollosPapelera } from '../services/inventario';

/** Una fila de la papelera, sea del sector que sea. */
interface Fila {
  id: number;
  titulo: string;
  detalle: ReactNode;
  nombreToast: string;
}

export function Papelera() {
  const proveedores = useProveedoresPapelera();
  const rollos = useRollosPapelera();
  const insumos = useInsumosPapelera();

  const restaurarProveedor = usePapeleraProveedor();
  const eliminarProveedor = useEliminarProveedor();
  const restaurarRollo = usePapeleraItem('tela');
  const eliminarRollo = useEliminarItem('tela');
  const restaurarInsumo = usePapeleraItem('insumo');
  const eliminarInsumo = useEliminarItem('insumo');

  // Cada uno ve lo borrado de los sectores que puede editar.
  const { puede } = usePermisos();
  const verProveedores = puede('proveedores', 'editar');
  const verInventario = puede('inventario', 'editar');

  const total = (verProveedores ? proveedores.data?.length ?? 0 : 0) + (verInventario ? (rollos.data?.length ?? 0) + (insumos.data?.length ?? 0) : 0);
  const cargando = (verProveedores && proveedores.isLoading) || (verInventario && (rollos.isLoading || insumos.isLoading));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Papelera"
        subtitle={cargando ? 'Cargando…' : total ? plural(total, 'registro eliminado', 'registros eliminados') : 'Lo que se elimina queda acá hasta que lo restaures o lo borres.'}
      />

      {verProveedores && (
      <Seccion
        titulo="Proveedores"
        vacio="No hay proveedores en la papelera."
        destino="Proveedores"
        query={proveedores}
        filas={(proveedores.data ?? []).map((p) => ({
          id: p.id,
          titulo: p.nombre_comercial,
          nombreToast: p.nombre_comercial,
          detalle: (
            <>
              <span className="num">{p.codigo}</span> · {p.tipo?.nombre ?? '—'} · eliminado {formatRelative(p.deleted_at).toLowerCase()}
            </>
          ),
        }))}
        restaurar={restaurarProveedor}
        eliminar={eliminarProveedor}
      />
      )}

      {verInventario && (
      <Seccion
        titulo="Rollos de tela"
        vacio="No hay rollos en la papelera."
        destino="Inventario"
        query={rollos}
        filas={(rollos.data ?? []).map((r) => ({
          id: r.id,
          titulo: `${r.lote.tipo?.nombre ?? 'Tela'} · ${r.color}`,
          nombreToast: r.codigo,
          detalle: (
            <>
              <span className="num">{r.codigo}</span>
              {r.metros > 0 && <span className="num"> · {formatNum(r.metros_disponible)} m</span>}
              {r.kg > 0 && <span className="num"> · {formatNum(r.kg_disponible)} kg</span>} · eliminado {formatRelative(r.deleted_at).toLowerCase()}
            </>
          ),
        }))}
        restaurar={restaurarRollo}
        eliminar={eliminarRollo}
      />
      )}

      {verInventario && (
      <Seccion
        titulo="Insumos"
        vacio="No hay insumos en la papelera."
        destino="Inventario"
        query={insumos}
        filas={(insumos.data ?? []).map((i) => ({
          id: i.id,
          titulo: [i.lote.tipo?.nombre ?? 'Insumo', i.detalle].filter(Boolean).join(' · '),
          nombreToast: i.codigo,
          detalle: (
            <>
              <span className="num">
                {i.codigo} · {formatNum(i.cantidad_disponible)} {i.lote.unidad}
              </span>{' '}
              · eliminado {formatRelative(i.deleted_at).toLowerCase()}
            </>
          ),
        }))}
        restaurar={restaurarInsumo}
        eliminar={eliminarInsumo}
      />
      )}
    </div>
  );
}

interface SeccionProps {
  titulo: string;
  vacio: string;
  destino: string;
  query: Pick<UseQueryResult, 'isLoading' | 'isError' | 'error' | 'refetch'>;
  filas: Fila[];
  restaurar: { mutateAsync: (v: { id: number; enviar: boolean }) => Promise<unknown> };
  eliminar: { mutateAsync: (id: number) => Promise<unknown>; isPending: boolean };
}

function Seccion({ titulo, vacio, destino, query, filas, restaurar, eliminar }: SeccionProps) {
  const [aEliminar, setAEliminar] = useState<Fila | null>(null);
  const [restaurando, setRestaurando] = useState<number | null>(null);

  const onRestaurar = async (f: Fila) => {
    setRestaurando(f.id);
    try {
      await restaurar.mutateAsync({ id: f.id, enviar: false });
      toast.success(`${f.nombreToast} volvió a ${destino}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRestaurando(null);
    }
  };

  const onEliminar = async () => {
    if (!aEliminar) return;
    try {
      await eliminar.mutateAsync(aEliminar.id);
      toast.success(`${aEliminar.nombreToast} eliminado definitivamente`);
      setAEliminar(null);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Panel>
      <header className="flex items-center justify-between border-b border-border px-4 py-3 md:px-6">
        <h2 className="text-base font-medium">{titulo}</h2>
        {!query.isLoading && <span className="num text-xs text-faint">{filas.length}</span>}
      </header>

      {query.isError ? (
        <ErrorBlock message={`No se pudo cargar. ${errorMessage(query.error)}`} onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <div className="flex flex-col gap-2 px-4 py-4 md:px-6">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-32" />
        </div>
      ) : filas.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted md:px-6">{vacio}</p>
      ) : (
        <ul>
          {filas.map((f, i) => (
            <li key={f.id} className={clsx('flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center md:px-6', i > 0 && 'border-t border-rule')}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{f.titulo}</p>
                <p className="mt-0.5 truncate text-[13px] text-faint">{f.detalle}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" icon={<ArchiveRestore className="h-4 w-4" />} loading={restaurando === f.id} onClick={() => onRestaurar(f)}>
                  Restaurar
                </Button>
                <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setAEliminar(f)} className="hover:!bg-negative-bg hover:!text-negative">
                  Eliminar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={aEliminar !== null}
        title="¿Eliminar definitivamente?"
        message={
          <>
            Se borra <span className="text-ink">{aEliminar?.titulo}</span> para siempre. Esto no se puede deshacer.
          </>
        }
        confirmLabel="Eliminar para siempre"
        danger
        loading={eliminar.isPending}
        onConfirm={onEliminar}
        onClose={() => setAEliminar(null)}
      />
    </Panel>
  );
}
