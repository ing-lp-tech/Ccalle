import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button, Field, Input, Modal, Select } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { decimalChars, formatDate, formatMoney, numToInput, parseDecimal, plural } from '../../lib/format';
import { useProveedores } from '../../services/proveedores';
import { useActualizarLote, useTiposInsumo, useTiposTela, type Clase } from '../../services/inventario';
import type { LoteInsumo, LoteTela } from '../../types';
import { ProveedorOptions, UNIDADES } from './comun';
import { formatUsd } from '../../services/cotizacion';

interface Props {
  open: boolean;
  clase: Clase;
  lote: LoteTela | LoteInsumo | null;
  /** Cuántos rollos/insumos activos tiene el lote. */
  cantidad: number;
  onClose: () => void;
}

export function LoteForm({ open, clase, lote, cantidad, onClose }: Props) {
  const esTela = clase === 'tela';
  const tiposTela = useTiposTela();
  const tiposInsumo = useTiposInsumo();
  const tipos = esTela ? tiposTela : tiposInsumo;
  const proveedores = useProveedores();
  const actualizar = useActualizarLote(clase);

  const [tipo, setTipo] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [costo, setCosto] = useState('');
  const [ancho, setAncho] = useState('');
  const [unidad, setUnidad] = useState('unidades');
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    if (!open || !lote) return;
    setIntento(false);
    setProveedor(lote.proveedor_id ? String(lote.proveedor_id) : '');
    if ('costo_metro' in lote) {
      setTipo(String(lote.tipo_tela_id));
      setCosto(numToInput(lote.costo_metro));
      setAncho(numToInput(lote.ancho_cm));
    } else {
      setTipo(String(lote.tipo_insumo_id));
      setCosto(numToInput(lote.costo_unitario));
      setUnidad(lote.unidad);
    }
  }, [open, lote]);

  const costoNum = parseDecimal(costo);
  const anchoNum = parseDecimal(ancho);
  const errCosto = costoNum !== null && (Number.isNaN(costoNum) || costoNum < 0) ? 'Escribí un número, ej: 2500.' : undefined;
  const errAncho = anchoNum !== null && (Number.isNaN(anchoNum) || anchoNum <= 0) ? 'Escribí el ancho en centímetros.' : undefined;

  // Equivalente en dólares con la cotización guardada el día del ingreso.
  const cotizacion = lote?.cotizacion_usd ?? null;
  const hintUsd = cotizacion
    ? `${costoNum && costoNum > 0 ? `= ${formatUsd(costoNum / cotizacion)} · ` : ''}blue ${formatMoney(cotizacion)} del ${lote ? formatDate(lote.created_at) : ''}`
    : 'Este lote no tiene cotización del dólar guardada.';

  // Un proveedor del lote que ya está en la papelera igual se muestra en la lista.
  const listaProveedores = proveedores.data ?? [];
  const proveedorFaltante = lote?.proveedor && !listaProveedores.some((p) => p.id === lote.proveedor?.id) ? lote.proveedor : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (!lote || !tipo || errCosto || errAncho) return;
    const proveedorId = proveedor ? Number(proveedor) : null;
    try {
      await actualizar.mutateAsync({
        id: lote.id,
        input: esTela
          ? { tipo_tela_id: Number(tipo), proveedor_id: proveedorId, costo_metro: costoNum ?? 0, ancho_cm: anchoNum }
          : { tipo_insumo_id: Number(tipo), proveedor_id: proveedorId, unidad, costo_unitario: costoNum ?? 0 },
      });
      toast.success('Lote actualizado');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="sm"
      title={lote ? `Lote del ${formatDate(lote.created_at)}` : 'Lote'}
      description={`Los cambios valen para ${esTela ? plural(cantidad, 'rollo', 'rollos') : plural(cantidad, 'insumo', 'insumos')} de este ingreso. Los códigos no cambian.`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="lote-form" loading={actualizar.isPending}>
            Guardar lote
          </Button>
        </>
      }
    >
      <form id="lote-form" onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Field label={esTela ? 'Tipo de tela' : 'Tipo de insumo'} error={intento && !tipo ? 'Elegí el tipo.' : undefined}>
            {(p) => (
              <Select {...p} value={tipo} onChange={(e) => setTipo(e.target.value)}>
                {tipos.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="Proveedor (del lote)" optional>
            {(p) => (
              <Select {...p} value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
                <option value="">Sin proveedor</option>
                {proveedorFaltante && <option value={proveedorFaltante.id}>{proveedorFaltante.nombre_comercial} (en papelera)</option>}
                <ProveedorOptions proveedores={listaProveedores} preferir={esTela ? /tela/ : /avio|insumo|merceria/} />
              </Select>
            )}
          </Field>
        </div>
        {esTela ? (
          <>
            <Field label="Costo ($/m)" optional error={intento ? errCosto : undefined} hint={hintUsd}>
              {(p) => <Input {...p} value={costo} inputMode="decimal" autoComplete="off" placeholder="0" className="num" onChange={(e) => setCosto(decimalChars(e.target.value))} />}
            </Field>
            <Field label="Ancho (cm)" optional error={intento ? errAncho : undefined}>
              {(p) => <Input {...p} value={ancho} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setAncho(decimalChars(e.target.value))} />}
            </Field>
          </>
        ) : (
          <>
            <Field label="Unidad">
              {(p) => (
                <Select {...p} value={unidad} onChange={(e) => setUnidad(e.target.value)}>
                  {[...new Set([...UNIDADES, unidad])].map((u) => (
                    <option key={u} value={u}>
                      {u[0].toUpperCase() + u.slice(1)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Costo ($/u)" optional error={intento ? errCosto : undefined} hint={hintUsd}>
              {(p) => <Input {...p} value={costo} inputMode="decimal" autoComplete="off" placeholder="0" className="num" onChange={(e) => setCosto(decimalChars(e.target.value))} />}
            </Field>
          </>
        )}
      </form>
    </Modal>
  );
}
