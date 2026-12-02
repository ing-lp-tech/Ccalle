import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Check, Copy, KeyRound, RefreshCw, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Field, Input, Modal, Select } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { formatDate } from '../../lib/format';
import { generarPassword, useActualizarEmpleado, useCambiarPassword, useCrearEmpleado, useEliminarEmpleado, useRoles } from '../../services/equipo';
import type { Perfil } from '../../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface Props {
  open: boolean;
  empleado: Perfil | null; // null = alta
  yo: string;
  onClose: () => void;
}

export function EmpleadoForm({ open, empleado, yo, onClose }: Props) {
  const roles = useRoles();
  const crear = useCrearEmpleado();
  const actualizar = useActualizarEmpleado();
  const cambiarPass = useCambiarPassword();
  const eliminar = useEliminarEmpleado();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('');
  const [activo, setActivo] = useState(true);
  const [nuevaPass, setNuevaPass] = useState<string | null>(null);
  const [intento, setIntento] = useState(false);
  const [creado, setCreado] = useState<{ email: string; password: string } | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [aEliminar, setAEliminar] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIntento(false);
    setCreado(null);
    setCopiado(false);
    setNuevaPass(null);
    setNombre(empleado?.nombre ?? '');
    setEmail(empleado?.email ?? '');
    setPassword(empleado ? '' : generarPassword());
    setRol(empleado?.rol_id ? String(empleado.rol_id) : '');
    setActivo(empleado?.activo ?? true);
  }, [open, empleado]);

  const esYo = empleado?.id === yo;
  const rolDueno = roles.data?.find((r) => r.es_dueno);
  // Un dueño no se puede sacar su propio rol de dueño ni darse de baja (quedaría afuera).
  const bloquearPropio = esYo && empleado?.rol_id === rolDueno?.id;

  const errores = {
    nombre: !nombre.trim() ? 'Escribí el nombre.' : undefined,
    email: !empleado && !EMAIL_RE.test(email.trim()) ? 'Escribí un email válido. Lo va a usar para entrar.' : undefined,
    password: !empleado && password.length < 8 ? 'Al menos 8 caracteres.' : undefined,
    rol: !rol ? 'Elegí qué tipo de empleado es.' : undefined,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (Object.values(errores).some(Boolean)) return;
    try {
      if (!empleado) {
        await crear.mutateAsync({ nombre, email, password, rol_id: Number(rol) });
        setCreado({ email: email.trim().toLowerCase(), password });
        return;
      }
      await actualizar.mutateAsync({ id: empleado.id, cambios: { nombre, rol_id: Number(rol), activo } });
      if (nuevaPass) {
        if (nuevaPass.length < 8) throw new Error('La contraseña nueva tiene que tener al menos 8 caracteres.');
        await cambiarPass.mutateAsync({ id: empleado.id, password: nuevaPass });
        toast.success(`Cambios guardados. Contraseña nueva de ${nombre.trim()}: ${nuevaPass}`, { duration: 15000 });
      } else {
        toast.success('Cambios guardados');
      }
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const copiar = async () => {
    if (!creado) return;
    const rolNombre = roles.data?.find((r) => String(r.id) === rol)?.nombre ?? '';
    const texto = `Ccalle Fábrica\n${location.origin}\nUsuario: ${creado.email}\nContraseña: ${creado.password}${rolNombre ? `\nRol: ${rolNombre}` : ''}`;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      toast.error('No se pudo copiar. Anotá los datos a mano.');
    }
  };

  const onEliminar = async () => {
    if (!empleado) return;
    try {
      await eliminar.mutateAsync(empleado.id);
      toast.success(`${empleado.nombre} eliminado`);
      setAEliminar(false);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const err = (k: keyof typeof errores) => (intento ? errores[k] : undefined);
  const guardando = crear.isPending || actualizar.isPending || cambiarPass.isPending;

  // ---------- Empleado recién creado: datos para pasarle ----------
  if (creado) {
    return (
      <Modal
        open={open}
        onClose={onClose}
        width="sm"
        title={`${nombre.trim()} ya puede entrar`}
        description="Pasale estos datos. Por seguridad, la contraseña no se vuelve a mostrar."
        footer={
          <>
            <Button icon={copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={copiar}>
              {copiado ? 'Copiado' : 'Copiar datos'}
            </Button>
            <Button variant="primary" onClick={onClose} data-autofocus>
              Listo
            </Button>
          </>
        }
      >
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 rounded-control border border-border p-4 text-sm">
          <dt className="text-faint">Dirección</dt>
          <dd className="truncate">{location.host}</dd>
          <dt className="text-faint">Usuario</dt>
          <dd className="truncate">{creado.email}</dd>
          <dt className="text-faint">Contraseña</dt>
          <dd className="num font-medium text-ink">{creado.password}</dd>
        </dl>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={empleado ? empleado.nombre : 'Nuevo empleado'}
        description={empleado ? `${empleado.email ?? ''} · alta ${formatDate(empleado.created_at)}` : 'Va a entrar a la app con su email y esta contraseña.'}
        footer={
          <>
            {empleado && !esYo && (
              <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setAEliminar(true)} className="hover:!bg-negative-bg hover:!text-negative sm:mr-auto">
                Eliminar
              </Button>
            )}
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" type="submit" form="empleado-form" loading={guardando}>
              {empleado ? 'Guardar cambios' : 'Crear empleado'}
            </Button>
          </>
        }
      >
        <form id="empleado-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nombre" error={err('nombre')}>
            {(p) => <Input {...p} value={nombre} maxLength={100} autoComplete="off" placeholder="Ej: Juan Pérez" onChange={(e) => setNombre(e.target.value)} />}
          </Field>

          <Field
            label="Rol"
            error={err('rol')}
            hint={bloquearPropio ? 'No podés sacarte tu propio rol de dueño.' : roles.data?.find((r) => String(r.id) === rol)?.descripcion ?? undefined}
          >
            {(p) => (
              <Select {...p} value={rol} onChange={(e) => setRol(e.target.value)} disabled={roles.isLoading || bloquearPropio}>
                <option value="" disabled>
                  {roles.isLoading ? 'Cargando roles…' : 'Elegí un rol'}
                </option>
                {roles.data?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          {!empleado ? (
            <>
              <div className="sm:col-span-2">
                <Field label="Email" error={err('email')}>
                  {(p) => <Input {...p} type="email" inputMode="email" autoComplete="off" value={email} maxLength={150} placeholder="empleado@gmail.com" onChange={(e) => setEmail(e.target.value)} />}
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Contraseña inicial" error={err('password')} hint="Se la pasás vos. Después la podés cambiar desde acá.">
                  {(p) => (
                    <div className="flex gap-2">
                      <Input {...p} value={password} maxLength={72} autoComplete="new-password" className="num" onChange={(e) => setPassword(e.target.value)} />
                      <Button type="button" icon={<RefreshCw className="h-4 w-4" />} onClick={() => setPassword(generarPassword())} className="h-11 mouse:h-10" aria-label="Generar otra contraseña">
                        <span className="hidden sm:inline">Otra</span>
                      </Button>
                    </div>
                  )}
                </Field>
              </div>
            </>
          ) : (
            <>
              <div className="sm:col-span-2">
                <span className="text-sm font-medium text-ink">Estado</span>
                <div className="mt-2 flex rounded-control border border-border bg-ground p-[3px]" role="radiogroup" aria-label="Estado del empleado">
                  {[
                    { v: true, l: 'Activo' },
                    { v: false, l: 'Dado de baja' },
                  ].map((o) => (
                    <button
                      key={o.l}
                      type="button"
                      role="radio"
                      aria-checked={activo === o.v}
                      disabled={bloquearPropio && !o.v}
                      onClick={() => setActivo(o.v)}
                      className={clsx(
                        'h-10 flex-1 rounded-[5px] text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 mouse:h-8',
                        activo === o.v ? (o.v ? 'bg-active font-medium text-ink' : 'bg-negative-bg font-medium text-negative') : 'text-muted hover:text-ink',
                      )}
                    >
                      {o.l}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-faint">{activo ? 'Puede entrar y usar los sectores de su rol.' : 'No puede ver ni cambiar nada. Su historial queda guardado.'}</p>
              </div>

              <div className="sm:col-span-2">
                {nuevaPass === null ? (
                  <Button type="button" size="sm" icon={<KeyRound className="h-4 w-4" />} onClick={() => setNuevaPass(generarPassword())}>
                    Cambiar contraseña
                  </Button>
                ) : (
                  <Field label="Contraseña nueva" hint="Se guarda al tocar Guardar cambios. Pasásela al empleado.">
                    {(p) => (
                      <div className="flex gap-2">
                        <Input {...p} value={nuevaPass} maxLength={72} autoComplete="new-password" className="num" onChange={(e) => setNuevaPass(e.target.value)} />
                        <Button type="button" onClick={() => setNuevaPass(null)} className="h-11 mouse:h-10">
                          No cambiar
                        </Button>
                      </div>
                    )}
                  </Field>
                )}
              </div>
            </>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={aEliminar}
        title="¿Eliminar al empleado?"
        message={
          <>
            <span className="text-ink">{empleado?.nombre}</span> no va a poder entrar más y se borra su usuario. Si solo querés que deje de entrar, mejor marcalo como <span className="text-ink">Dado de baja</span>.
          </>
        }
        confirmLabel="Eliminar"
        danger
        loading={eliminar.isPending}
        onConfirm={onEliminar}
        onClose={() => setAEliminar(false)}
      />
    </>
  );
}
