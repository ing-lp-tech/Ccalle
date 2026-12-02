import { useState } from 'react';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ErrorBlock, IconButton, Modal, Skeleton } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { useEliminarTipoInventario, useTiposInsumo, useTiposTela, type Clase } from '../../services/inventario';
import type { TipoInsumo, TipoTela } from '../../types';
import { detalleTipo } from './comun';
import { TipoForm } from './TipoForm';

interface Props {
  open: boolean;
  clase: Clase;
  onClose: () => void;
  /** Cuántos lotes (con rollos activos o en papelera) usan cada tipo. */
  usoPorTipo: Map<number, number>;
}

export function TiposModal({ open, clase, onClose, usoPorTipo }: Props) {
  const tiposTela = useTiposTela();
  const tiposInsumo = useTiposInsumo();
  const tipos = clase === 'tela' ? tiposTela : tiposInsumo;
  const eliminar = useEliminarTipoInventario(clase);
  const [form, setForm] = useState<{ tipo: TipoTela | TipoInsumo | null } | null>(null);

  const esTela = clase === 'tela';
  const lista: (TipoTela | TipoInsumo)[] = tipos.data ?? [];

  const borrar = async (t: TipoTela | TipoInsumo) => {
    try {
      await eliminar.mutateAsync(t.id);
      toast.success(`Tipo “${t.nombre}” eliminado`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={esTela ? 'Tipos de tela' : 'Tipos de insumo'}
        description={esTela ? 'Cada rollo que ingresa pertenece a uno de estos tipos.' : 'Cada insumo que ingresa pertenece a uno de estos tipos.'}
      >
        <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setForm({ tipo: null })} className="w-full sm:w-auto">
          {esTela ? 'Nuevo tipo de tela' : 'Nuevo tipo de insumo'}
        </Button>

        {tipos.isError ? (
          <ErrorBlock message={errorMessage(tipos.error)} onRetry={() => tipos.refetch()} />
        ) : (
          <ul className="mt-4">
            {tipos.isLoading &&
              [0, 1, 2].map((i) => (
                <li key={i} className="flex h-14 flex-col justify-center gap-1.5 border-t border-rule">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </li>
              ))}
            {!tipos.isLoading && lista.length === 0 && (
              <li className="border-t border-rule py-5 text-sm text-muted">Todavía no hay tipos. Agregá el primero con el botón de arriba.</li>
            )}
            {lista.map((t) => {
              const uso = usoPorTipo.get(t.id) ?? 0;
              const detalle = detalleTipo(t);
              return (
                <li key={t.id} className="flex min-h-14 items-center gap-2 border-t border-rule py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{t.nombre}</span>
                    <span className="mt-0.5 block truncate text-xs text-faint">{detalle || 'Sin composición'}</span>
                  </span>
                  <span className="num flex-none text-xs text-faint">{uso === 0 ? 'sin uso' : `${uso} ${uso === 1 ? 'ingreso' : 'ingresos'}`}</span>
                  <IconButton label={`Editar ${t.nombre}`} onClick={() => setForm({ tipo: t })}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={uso > 0 ? `No se puede eliminar: tiene ${uso} ingresos` : `Eliminar ${t.nombre}`}
                    tone="danger"
                    disabled={uso > 0 || eliminar.isPending}
                    onClick={() => borrar(t)}
                    className="disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-faint"
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
      <TipoForm open={form !== null} clase={clase} tipo={form?.tipo ?? null} onClose={() => setForm(null)} />
    </>
  );
}
