import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { formatDate, formatPhone, normalize, onlyDigits } from '../../lib/format';
import { useGuardarProveedor, useGuardarTipo, useTiposProveedor } from '../../services/proveedores';
import type { Proveedor, ProveedorInput } from '../../types';

const NUEVO_TIPO = '__nuevo';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface Props {
  open: boolean;
  proveedor: Proveedor | null; // null = alta
  existentes: Proveedor[];
  onClose: () => void;
  onPapelera: (p: Proveedor) => void;
  /** Permiso de solo ver: muestra los datos sin poder cambiarlos. */
  soloLectura?: boolean;
}

type Form = { nombre_comercial: string; tipo: string; telefono: string; email: string; direccion: string; observaciones: string };

const vacio: Form = { nombre_comercial: '', tipo: '', telefono: '', email: '', direccion: '', observaciones: '' };

export function ProveedorForm({ open, proveedor, existentes, onClose, onPapelera, soloLectura = false }: Props) {
  const tipos = useTiposProveedor();
  const guardar = useGuardarProveedor();
  const guardarTipo = useGuardarTipo();

  const [form, setForm] = useState<Form>(vacio);
  const [nuevoTipo, setNuevoTipo] = useState('');
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIntento(false);
    setNuevoTipo('');
    setForm(
      proveedor
        ? {
            nombre_comercial: proveedor.nombre_comercial,
            tipo: String(proveedor.tipo_id),
            telefono: proveedor.telefono ?? '',
            email: proveedor.email ?? '',
            direccion: proveedor.direccion ?? '',
            observaciones: proveedor.observaciones ?? '',
          }
        : vacio,
    );
  }, [open, proveedor]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const errores = useMemo(() => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (!form.nombre_comercial.trim()) e.nombre_comercial = 'Escribí el nombre comercial.';
    if (!form.tipo || form.tipo === NUEVO_TIPO) e.tipo = form.tipo === NUEVO_TIPO ? 'Agregá el tipo nuevo o elegí uno de la lista.' : 'Elegí el tipo de proveedor.';
    if (form.telefono && (form.telefono.length < 6 || form.telefono.length > 20)) e.telefono = 'Entre 6 y 20 dígitos.';
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) e.email = 'Revisá el email, parece incompleto.';
    return e;
  }, [form]);

  // Aviso (no bloquea) si ya hay otro proveedor con el mismo nombre.
  const duplicado = useMemo(() => {
    const n = normalize(form.nombre_comercial.trim());
    if (!n) return null;
    return existentes.find((p) => p.id !== proveedor?.id && normalize(p.nombre_comercial) === n) ?? null;
  }, [form.nombre_comercial, existentes, proveedor]);

  const agregarTipo = async () => {
    const nombre = nuevoTipo.trim();
    if (!nombre) return;
    try {
      const t = await guardarTipo.mutateAsync({ nombre });
      set('tipo', String(t.id));
      setNuevoTipo('');
      toast.success(`Tipo “${t.nombre}” agregado`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (Object.keys(errores).length) return;
    const input: ProveedorInput = {
      nombre_comercial: form.nombre_comercial,
      tipo_id: Number(form.tipo),
      telefono: form.telefono,
      email: form.email,
      direccion: form.direccion,
      observaciones: form.observaciones,
    };
    try {
      const p = await guardar.mutateAsync({ id: proveedor?.id, input });
      toast.success(proveedor ? 'Cambios guardados' : `${p.nombre_comercial} agregado como ${p.codigo}`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const err = (k: keyof Form) => (intento ? errores[k] : undefined);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={proveedor ? proveedor.nombre_comercial : 'Nuevo proveedor'}
      description={
        proveedor ? (
          <span className="num">
            {proveedor.codigo} · alta {formatDate(proveedor.created_at)}
          </span>
        ) : (
          'El código PROV se asigna solo al guardar.'
        )
      }
      footer={
        soloLectura ? (
          <Button onClick={onClose}>Cerrar</Button>
        ) : (
        <>
          {proveedor && (
            <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => onPapelera(proveedor)} className="hover:!bg-negative-bg hover:!text-negative sm:mr-auto">
              Enviar a papelera
            </Button>
          )}
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="proveedor-form" loading={guardar.isPending}>
            {proveedor ? 'Guardar cambios' : 'Agregar proveedor'}
          </Button>
        </>
        )
      }
    >
      <form id="proveedor-form" onSubmit={submit} noValidate>
        <fieldset disabled={soloLectura} className="grid grid-cols-1 gap-4 disabled:opacity-80 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nombre comercial" error={err('nombre_comercial')} hint={duplicado ? `Ya existe ${duplicado.codigo} con este nombre.` : undefined}>
            {(p) => <Input {...p} value={form.nombre_comercial} maxLength={150} autoComplete="off" onChange={(e) => set('nombre_comercial', e.target.value)} />}
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field label="Tipo de proveedor" error={err('tipo')}>
            {(p) => (
              <Select {...p} value={form.tipo} onChange={(e) => set('tipo', e.target.value)} disabled={tipos.isLoading}>
                <option value="" disabled>
                  {tipos.isLoading ? 'Cargando tipos…' : 'Elegí un tipo'}
                </option>
                {tipos.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
                <option value={NUEVO_TIPO}>+ Agregar tipo nuevo…</option>
              </Select>
            )}
          </Field>
          {form.tipo === NUEVO_TIPO && (
            <div className="anim-rise mt-2 flex gap-2">
              <Input
                aria-label="Nombre del tipo nuevo"
                placeholder="Ej: Tintorería"
                value={nuevoTipo}
                maxLength={60}
                autoFocus
                onChange={(e) => setNuevoTipo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    agregarTipo();
                  }
                }}
              />
              <Button onClick={agregarTipo} loading={guardarTipo.isPending} disabled={!nuevoTipo.trim()} className="h-11 mouse:h-10">
                Agregar
              </Button>
            </div>
          )}
        </div>

        <Field label="Teléfono / WhatsApp" optional error={err('telefono')} hint={form.telefono ? formatPhone(form.telefono) : 'Con código de país y área. Ej: 5491160454366'}>
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              autoComplete="off"
              value={form.telefono}
              maxLength={20}
              onChange={(e) => set('telefono', onlyDigits(e.target.value))}
              className="num"
            />
          )}
        </Field>

        <Field label="Email" optional error={err('email')}>
          {(p) => <Input {...p} type="email" inputMode="email" autoComplete="off" value={form.email} maxLength={150} onChange={(e) => set('email', e.target.value)} />}
        </Field>

        <div className="sm:col-span-2">
          <Field label="Dirección" optional>
            {(p) => <Input {...p} value={form.direccion} maxLength={200} autoComplete="off" onChange={(e) => set('direccion', e.target.value)} />}
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field label="Observaciones" optional>
            {(p) => <Textarea {...p} value={form.observaciones} rows={3} onChange={(e) => set('observaciones', e.target.value)} />}
          </Field>
        </div>
        </fieldset>
      </form>
    </Modal>
  );
}
