import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { Button, IconButton, Input, Modal, Skeleton } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { useEliminarTipo, useGuardarTipo, useTiposProveedor } from '../../services/proveedores';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Cuántos proveedores (activos o en papelera) usan cada tipo. */
  usoPorTipo: Map<number, number>;
}

export function TiposModal({ open, onClose, usoPorTipo }: Props) {
  const tipos = useTiposProveedor();
  const guardar = useGuardarTipo();
  const eliminar = useEliminarTipo();
  const [nuevo, setNuevo] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editNombre, setEditNombre] = useState('');

  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    if (!nuevo.trim()) return;
    try {
      await guardar.mutateAsync({ nombre: nuevo });
      setNuevo('');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const renombrar = async () => {
    if (editId === null || !editNombre.trim()) return;
    try {
      await guardar.mutateAsync({ id: editId, nombre: editNombre });
      setEditId(null);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const borrar = async (id: number, nombre: string) => {
    try {
      await eliminar.mutateAsync(id);
      toast.success(`Tipo “${nombre}” eliminado`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Tipos de proveedor" description="Sirven para agrupar y filtrar a los proveedores." width="sm">
      <form onSubmit={agregar} className="flex gap-2">
        <Input aria-label="Nombre del tipo nuevo" placeholder="Nuevo tipo, ej: Tintorería" value={nuevo} maxLength={60} onChange={(e) => setNuevo(e.target.value)} />
        <Button type="submit" variant="primary" loading={guardar.isPending && editId === null} disabled={!nuevo.trim()} className="h-11 mouse:h-10">
          Agregar
        </Button>
      </form>

      <ul className="mt-4">
        {tipos.isLoading &&
          [0, 1, 2, 3].map((i) => (
            <li key={i} className="flex h-12 items-center border-t border-rule">
              <Skeleton className="h-4 w-40" />
            </li>
          ))}
        {tipos.data?.map((t) => {
          const uso = usoPorTipo.get(t.id) ?? 0;
          const editando = editId === t.id;
          return (
            <li key={t.id} className="flex min-h-12 items-center gap-2 border-t border-rule py-1.5">
              {editando ? (
                <>
                  <Input
                    aria-label={`Nuevo nombre para ${t.nombre}`}
                    value={editNombre}
                    maxLength={60}
                    autoFocus
                    onChange={(e) => setEditNombre(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') renombrar();
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setEditId(null);
                      }
                    }}
                    className="h-11 mouse:h-9"
                  />
                  <IconButton label="Guardar nombre" onClick={renombrar}>
                    <Check className="h-4 w-4" />
                  </IconButton>
                  <IconButton label="Cancelar" onClick={() => setEditId(null)}>
                    <X className="h-4 w-4" />
                  </IconButton>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm">{t.nombre}</span>
                  <span className="num text-xs text-faint">{uso === 0 ? 'sin uso' : `${uso} ${uso === 1 ? 'proveedor' : 'proveedores'}`}</span>
                  <IconButton
                    label={`Renombrar ${t.nombre}`}
                    onClick={() => {
                      setEditId(t.id);
                      setEditNombre(t.nombre);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={uso > 0 ? `No se puede eliminar: lo usan ${uso} proveedores` : `Eliminar ${t.nombre}`}
                    tone="danger"
                    disabled={uso > 0 || eliminar.isPending}
                    onClick={() => borrar(t.id, t.nombre)}
                    className="disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-faint"
                  >
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
