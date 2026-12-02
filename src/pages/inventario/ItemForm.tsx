import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { Button, Field, Input, Modal } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { decimalChars, formatDate, formatMoney, formatNum, numToInput, parseDecimal } from '../../lib/format';
import { useActualizarItem, type Clase } from '../../services/inventario';
import { formatUsd } from '../../services/cotizacion';
import type { Insumo, RolloTela } from '../../types';
import { EstadoPill, estadoInsumo, estadoRollo } from './comun';

interface Props {
  open: boolean;
  clase: Clase;
  item: RolloTela | Insumo | null;
  onClose: () => void;
  onPapelera: (item: RolloTela | Insumo) => void;
  onEditarLote: (item: RolloTela | Insumo) => void;
  /** Permiso de solo ver: muestra el rollo sin poder cambiarlo. */
  soloLectura?: boolean;
}

type Form = { texto: string; cant: string; cantDisp: string; kg: string; kgDisp: string };

export function ItemForm({ open, clase, item, onClose, onPapelera, onEditarLote, soloLectura = false }: Props) {
  const actualizar = useActualizarItem(clase);
  const [form, setForm] = useState<Form>({ texto: '', cant: '', cantDisp: '', kg: '', kgDisp: '' });
  const [intento, setIntento] = useState(false);
  const esTela = clase === 'tela';
  const rollo = item && 'color' in item ? item : null;
  const insumo = item && !('color' in item) ? item : null;

  useEffect(() => {
    if (!open || !item) return;
    setIntento(false);
    if ('color' in item) {
      setForm({ texto: item.color, cant: numToInput(item.metros), cantDisp: numToInput(item.metros_disponible), kg: numToInput(item.kg), kgDisp: numToInput(item.kg_disponible) });
    } else {
      setForm({ texto: item.detalle ?? '', cant: numToInput(item.cantidad), cantDisp: numToInput(item.cantidad_disponible), kg: '', kgDisp: '' });
    }
  }, [open, item]);

  // Si lo disponible era igual a lo ingresado (sin usar), sigue igual al corregir lo ingresado.
  const setTotal = (campo: 'cant' | 'kg', v: string) =>
    setForm((f) => {
      const disp = campo === 'cant' ? 'cantDisp' : 'kgDisp';
      return { ...f, [campo]: v, ...(f[disp] === f[campo] ? { [disp]: v } : {}) };
    });

  const n = {
    cant: parseDecimal(form.cant) ?? 0,
    cantDisp: parseDecimal(form.cantDisp) ?? 0,
    kg: parseDecimal(form.kg) ?? 0,
    kgDisp: parseDecimal(form.kgDisp) ?? 0,
  };
  const malo = (x: number) => Number.isNaN(x) || x < 0;

  const errores: Partial<Record<keyof Form, string>> = {};
  if (esTela && !form.texto.trim()) errores.texto = 'Escribí el color.';
  if (malo(n.cant)) errores.cant = 'Número inválido.';
  if (malo(n.kg)) errores.kg = 'Número inválido.';
  if (esTela && !errores.cant && !errores.kg && n.cant <= 0 && n.kg <= 0) errores.cant = 'Cargá metros o kg.';
  if (!esTela && !errores.cant && n.cant <= 0) errores.cant = 'Tiene que ser mayor a 0.';
  if (malo(n.cantDisp)) errores.cantDisp = 'Número inválido.';
  else if (!errores.cant && n.cantDisp > n.cant) errores.cantDisp = `No puede superar lo ingresado (${formatNum(n.cant)}).`;
  if (esTela) {
    if (malo(n.kgDisp)) errores.kgDisp = 'Número inválido.';
    else if (!errores.kg && n.kgDisp > n.kg) errores.kgDisp = `No puede superar lo ingresado (${formatNum(n.kg)}).`;
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!item || Object.keys(errores).length) return;
    try {
      await actualizar.mutateAsync({
        id: item.id,
        input: esTela
          ? { color: form.texto, metros: n.cant, kg: n.kg, metros_disponible: n.cantDisp, kg_disponible: n.kgDisp }
          : { detalle: form.texto, cantidad: n.cant, cantidad_disponible: n.cantDisp },
      });
      toast.success(`${item.codigo} actualizado`);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const err = (k: keyof Form) => (intento ? errores[k] : undefined);
  const unidad = insumo?.lote.unidad ?? '';
  const estadoActual = esTela
    ? estadoRollo({ metros: n.cant, kg: n.kg, metros_disponible: n.cantDisp, kg_disponible: n.kgDisp })
    : estadoInsumo({ cantidad: n.cant, cantidad_disponible: n.cantDisp });

  const lote = rollo?.lote ?? insumo?.lote;
  const resumenLote = rollo
    ? [rollo.lote.tipo?.nombre, rollo.lote.proveedor?.nombre_comercial, rollo.lote.costo_metro ? `${formatMoney(rollo.lote.costo_metro)}/m${rollo.lote.costo_metro_usd ? ` (${formatUsd(rollo.lote.costo_metro_usd)})` : ''}` : null, rollo.lote.ancho_cm ? `${formatNum(rollo.lote.ancho_cm)} cm` : null]
    : insumo
      ? [insumo.lote.tipo?.nombre, insumo.lote.proveedor?.nombre_comercial, insumo.lote.costo_unitario ? `${formatMoney(insumo.lote.costo_unitario)} c/u${insumo.lote.costo_unitario_usd ? ` (${formatUsd(insumo.lote.costo_unitario_usd)})` : ''}` : null, insumo.lote.unidad]
      : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item?.codigo ?? ''}
      description={item ? <span className="num">Ingresado el {formatDate(item.created_at)}</span> : undefined}
      footer={
        item &&
        (soloLectura ? (
          <Button onClick={onClose}>Cerrar</Button>
        ) : (
          <>
            <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => onPapelera(item)} className="hover:!bg-negative-bg hover:!text-negative sm:mr-auto">
              Enviar a papelera
            </Button>
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" type="submit" form="item-form" loading={actualizar.isPending}>
              Guardar cambios
            </Button>
          </>
        ))
      }
    >
      {item && lote && (
        <form id="item-form" onSubmit={submit} noValidate>
          <fieldset disabled={soloLectura} className="flex flex-col gap-5">
          {/* Lote al que pertenece */}
          <div className="flex items-center gap-3 rounded-control border border-border px-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-faint">Lote del {formatDate(lote.created_at)}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">{resumenLote.filter(Boolean).join(' · ')}</span>
            </span>
            {!soloLectura && (
              <Button size="sm" variant="ghost" icon={<Pencil className="h-4 w-4" />} type="button" onClick={() => onEditarLote(item)}>
                Editar lote
              </Button>
            )}
          </div>

          <Field label={esTela ? 'Color' : 'Detalle'} optional={!esTela} error={err('texto')}>
            {(p) => <Input {...p} value={form.texto} maxLength={esTela ? 60 : 100} autoComplete="off" placeholder={esTela ? 'Ej: Azul' : 'Ej: Negro 15mm'} onChange={(e) => setForm((f) => ({ ...f, texto: e.target.value }))} />}
          </Field>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Cantidades</span>
              <EstadoPill estado={estadoActual} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={esTela ? 'Metros ingresados' : `Ingresado (${unidad})`} error={err('cant')}>
                {(p) => <Input {...p} value={form.cant} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setTotal('cant', decimalChars(e.target.value))} />}
              </Field>
              <Field label={esTela ? 'Metros disponibles' : `Disponible (${unidad})`} error={err('cantDisp')}>
                {(p) => <Input {...p} value={form.cantDisp} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setForm((f) => ({ ...f, cantDisp: decimalChars(e.target.value) }))} />}
              </Field>
              {esTela && (
                <>
                  <Field label="Kg ingresados" error={err('kg')}>
                    {(p) => <Input {...p} value={form.kg} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setTotal('kg', decimalChars(e.target.value))} />}
                  </Field>
                  <Field label="Kg disponibles" error={err('kgDisp')}>
                    {(p) => <Input {...p} value={form.kgDisp} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setForm((f) => ({ ...f, kgDisp: decimalChars(e.target.value) }))} />}
                  </Field>
                </>
              )}
            </div>
            <div className={soloLectura ? 'hidden' : 'mt-3 flex flex-wrap gap-2'}>
              <Button size="sm" type="button" onClick={() => setForm((f) => ({ ...f, cantDisp: f.cant, kgDisp: f.kg }))}>
                Sin usar
              </Button>
              <Button size="sm" type="button" onClick={() => setForm((f) => ({ ...f, cantDisp: '0', kgDisp: esTela ? '0' : f.kgDisp }))}>
                Marcar agotado
              </Button>
            </div>
          </div>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
