import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Field, Input, Modal } from '../../components/ui';
import { MODULOS_CON_PERMISO } from '../../config/modules';
import { errorMessage } from '../../lib/supabase';
import { useEliminarRol, useGuardarRol } from '../../services/equipo';
import type { NivelPermiso, Rol } from '../../types';

type Nivel = NivelPermiso | 'no';

const OPCIONES: { v: Nivel; l: string }[] = [
  { v: 'no', l: 'Sin acceso' },
  { v: 'ver', l: 'Ver' },
  { v: 'editar', l: 'Editar' },
];

interface Props {
  open: boolean;
  rol: Rol | null; // null = nuevo
  empleados: number;
  onClose: () => void;
}

export function RolForm({ open, rol, empleados, onClose }: Props) {
  const guardar = useGuardarRol();
  const eliminar = useEliminarRol();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [niveles, setNiveles] = useState<Record<string, Nivel>>({});
  const [intento, setIntento] = useState(false);
  const [aEliminar, setAEliminar] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIntento(false);
    setNombre(rol?.nombre ?? '');
    setDescripcion(rol?.descripcion ?? '');
    setNiveles(Object.fromEntries((rol?.permisos ?? []).map((p) => [p.modulo, p.nivel])));
  }, [open, rol]);

  const esDueno = Boolean(rol?.es_dueno);
  const errNombre = !nombre.trim() ? 'Escribí el nombre del rol.' : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (errNombre) return;
    const permisos = Object.fromEntries(Object.entries(niveles).filter(([, v]) => v !== 'no')) as Record<string, NivelPermiso>;
    try {
      await guardar.mutateAsync({ id: rol?.id, nombre, descripcion, permisos });
      toast.success(rol ? 'Rol guardado' : `Rol “${nombre.trim()}” creado`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const onEliminar = async () => {
    if (!rol) return;
    try {
      await eliminar.mutateAsync(rol.id);
      toast.success(`Rol “${rol.nombre}” eliminado`);
      setAEliminar(false);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const todos = (v: Nivel) => setNiveles(Object.fromEntries(MODULOS_CON_PERMISO.map((m) => [m.key, v])));

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={rol ? rol.nombre : 'Nuevo rol'}
        description={esDueno ? 'El dueño tiene acceso total y administra el Equipo. Sus permisos no se cambian.' : 'Elegí a qué sectores puede entrar y si puede cambiar cosas.'}
        footer={
          <>
            {rol && !esDueno && (
              <Button
                variant="ghost"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={() => setAEliminar(true)}
                disabled={empleados > 0}
                title={empleados > 0 ? 'Tiene empleados asignados: cambiales el rol primero' : undefined}
                className="hover:!bg-negative-bg hover:!text-negative sm:mr-auto"
              >
                Eliminar rol
              </Button>
            )}
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" type="submit" form="rol-form" loading={guardar.isPending}>
              {rol ? 'Guardar rol' : 'Crear rol'}
            </Button>
          </>
        }
      >
        <form id="rol-form" onSubmit={submit} noValidate className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <Field label="Nombre" error={intento ? errNombre : undefined}>
              {(p) => <Input {...p} value={nombre} maxLength={60} autoComplete="off" placeholder="Ej: Cortador" onChange={(e) => setNombre(e.target.value)} />}
            </Field>
            <Field label="Descripción" optional>
              {(p) => <Input {...p} value={descripcion} maxLength={200} autoComplete="off" placeholder="Qué hace este tipo de empleado" onChange={(e) => setDescripcion(e.target.value)} />}
            </Field>
          </div>

          {esDueno ? (
            <p className="rounded-control border border-border px-4 py-3 text-sm text-muted">Acceso total a todos los sectores, la Papelera y el Equipo.</p>
          ) : (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Permisos por sector</span>
                <span className="flex gap-1 text-xs">
                  <span className="text-faint">Todos:</span>
                  {OPCIONES.map((o) => (
                    <button key={o.v} type="button" onClick={() => todos(o.v)} className="min-h-10 rounded px-1.5 text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink mouse:min-h-0">
                      {o.l}
                    </button>
                  ))}
                </span>
              </div>
              <ul className="rounded-control border border-border">
                {MODULOS_CON_PERMISO.map((m, i) => {
                  const actual = niveles[m.key] ?? 'no';
                  return (
                    <li key={m.key} className={clsx('flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4', i > 0 && 'border-t border-rule')}>
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        <m.icon className={clsx('h-4 w-4 flex-none', actual === 'no' ? 'text-faint' : 'text-ink')} strokeWidth={1.75} aria-hidden />
                        <span className={clsx('truncate text-sm', actual === 'no' ? 'text-muted' : 'text-ink')}>{m.label}</span>
                        {!m.listo && <span className="text-[11px] text-faint">pronto</span>}
                      </span>
                      <span className="flex flex-none rounded-control border border-border bg-ground p-[3px]" role="radiogroup" aria-label={`Permiso en ${m.label}`}>
                        {OPCIONES.map((o) => (
                          <button
                            key={o.v}
                            type="button"
                            role="radio"
                            aria-checked={actual === o.v}
                            onClick={() => setNiveles((n) => ({ ...n, [m.key]: o.v }))}
                            className={clsx(
                              'h-10 flex-1 whitespace-nowrap rounded-[5px] px-3 text-[13px] transition-colors sm:flex-none mouse:h-8',
                              actual === o.v ? (o.v === 'no' ? 'bg-raised text-muted' : 'bg-ink font-medium text-ground') : 'text-faint hover:text-ink',
                            )}
                          >
                            {o.l}
                          </button>
                        ))}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-faint">
                <span className="text-muted">Ver</span>: puede mirar. <span className="text-muted">Editar</span>: además carga, cambia y manda a la papelera. Los sectores “pronto” quedan listos para cuando se construyan.
              </p>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={aEliminar}
        title="¿Eliminar el rol?"
        message={
          <>
            Se borra el rol <span className="text-ink">{rol?.nombre}</span> con sus permisos.
          </>
        }
        confirmLabel="Eliminar rol"
        danger
        loading={eliminar.isPending}
        onConfirm={onEliminar}
        onClose={() => setAEliminar(false)}
      />
    </>
  );
}
