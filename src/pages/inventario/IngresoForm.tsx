import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Copy, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Field, IconButton, Input, Modal, Select } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { decimalChars, formatMoney, formatNum, parseDecimal, plural } from '../../lib/format';
import { useProveedores } from '../../services/proveedores';
import { formatUsd, useDolarBlue } from '../../services/cotizacion';
import { useIngresarInsumos, useIngresarRollos, useTiposInsumo, useTiposTela, type Clase } from '../../services/inventario';
import { ProveedorOptions, UNIDADES, detalleTipo, prefijo } from './comun';
import { TipoForm } from './TipoForm';

interface Props {
  open: boolean;
  clase: Clase;
  onClose: () => void;
}

type Fila = { key: number; texto: string; cant: string; kg: string };

let siguiente = 1;
const filaVacia = (): Fila => ({ key: siguiente++, texto: '', cant: '', kg: '' });

export function IngresoForm({ open, clase, onClose }: Props) {
  const esTela = clase === 'tela';
  const tiposTela = useTiposTela();
  const tiposInsumo = useTiposInsumo();
  const tipos = esTela ? tiposTela : tiposInsumo;
  const proveedores = useProveedores();
  const ingresarRollos = useIngresarRollos();
  const ingresarInsumos = useIngresarInsumos();
  const guardando = ingresarRollos.isPending || ingresarInsumos.isPending;
  // Dólar blue (venta): se pide al abrir el formulario y se guarda con el lote.
  const dolar = useDolarBlue(open);

  const [tipo, setTipo] = useState('');
  const [costo, setCosto] = useState('');
  const [ancho, setAncho] = useState('150');
  const [unidad, setUnidad] = useState('unidades');
  const [proveedor, setProveedor] = useState('');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [intento, setIntento] = useState(false);
  const [nuevoTipo, setNuevoTipo] = useState(false);
  const [descartar, setDescartar] = useState(false);
  const listaRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    setTipo('');
    setCosto('');
    setAncho('150');
    setUnidad('unidades');
    setProveedor('');
    setFilas([filaVacia(), filaVacia()]);
    setIntento(false);
  }, [open]);

  // ---------- Validación ----------
  const costoNum = parseDecimal(costo);
  const anchoNum = parseDecimal(ancho);
  const errTipo = !tipo ? (esTela ? 'Elegí el tipo de tela.' : 'Elegí el tipo de insumo.') : undefined;
  const errCosto = costoNum !== null && (Number.isNaN(costoNum) || costoNum < 0) ? 'Escribí un número, ej: 2500 o 2.500,50.' : undefined;
  const errAncho = anchoNum !== null && (Number.isNaN(anchoNum) || anchoNum <= 0) ? 'Escribí el ancho en centímetros, ej: 150.' : undefined;

  const analisis = useMemo(() => {
    const usadas = filas.filter((f) => f.texto.trim() || f.cant.trim() || f.kg.trim());
    const errores = new Map<number, { texto?: boolean; cant?: boolean; kg?: boolean }>();
    let metros = 0;
    let kg = 0;
    usadas.forEach((f) => {
      const c = parseDecimal(f.cant);
      const k = parseDecimal(f.kg);
      const e: { texto?: boolean; cant?: boolean; kg?: boolean } = {};
      if (esTela) {
        if (!f.texto.trim()) e.texto = true;
        if (c !== null && (Number.isNaN(c) || c < 0)) e.cant = true;
        if (k !== null && (Number.isNaN(k) || k < 0)) e.kg = true;
        if (!e.cant && !e.kg && !((c ?? 0) > 0 || (k ?? 0) > 0)) {
          e.cant = true;
          e.kg = true;
        }
      } else if (c === null || Number.isNaN(c) || c <= 0) {
        e.cant = true;
      }
      if (Object.keys(e).length) errores.set(f.key, e);
      else {
        metros += c ?? 0;
        kg += k ?? 0;
      }
    });
    return { usadas, errores, metros, kg };
  }, [filas, esTela]);

  const errLista = analisis.usadas.length === 0 ? (esTela ? 'Cargá al menos un rollo.' : 'Cargá al menos una fila.') : analisis.errores.size ? (esTela ? 'Cada rollo necesita color y metros o kg.' : 'Cada fila necesita una cantidad mayor a 0.') : undefined;

  const tipoElegido = tipos.data?.find((t) => String(t.id) === tipo);
  const sucio = Boolean(tipo || costo || proveedor || analisis.usadas.length);

  // ---------- Filas ----------
  const set = (key: number, campo: 'texto' | 'cant' | 'kg', v: string) => setFilas((fs) => fs.map((f) => (f.key === key ? { ...f, [campo]: v } : f)));

  const enfocar = (index: number) =>
    requestAnimationFrame(() => listaRef.current?.querySelector<HTMLInputElement>(`[data-fila="${index}"]`)?.focus());

  const agregarFila = (despuesDe?: number, copia?: Fila) => {
    const nueva = copia ? { ...copia, key: siguiente++ } : filaVacia();
    const pos = despuesDe === undefined ? filas.length : filas.findIndex((f) => f.key === despuesDe) + 1;
    setFilas((fs) => [...fs.slice(0, pos), nueva, ...fs.slice(pos)]);
    enfocar(pos);
  };

  const quitarFila = (key: number) => setFilas((fs) => (fs.length === 1 ? [filaVacia()] : fs.filter((f) => f.key !== key)));

  // Enter en el último campo de una fila: pasa a la siguiente (o crea una nueva).
  const onEnter = (e: KeyboardEvent<HTMLInputElement>, index: number, ultimoCampo: boolean) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!ultimoCampo) {
      const inputs = [...(e.currentTarget.closest('li')?.querySelectorAll<HTMLInputElement>('input') ?? [])];
      inputs[inputs.indexOf(e.currentTarget) + 1]?.focus();
      return;
    }
    if (index === filas.length - 1) agregarFila();
    else enfocar(index + 1);
  };

  // ---------- Guardar ----------
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setIntento(true);
    if (errTipo || errCosto || errAncho || errLista) return;
    const proveedorId = proveedor ? Number(proveedor) : null;
    // Si la cotización no llegó todavía, se intenta una vez más antes de guardar.
    let cotizacion = dolar.data ?? null;
    if (!cotizacion) cotizacion = (await dolar.refetch()).data ?? null;
    try {
      if (esTela) {
        await ingresarRollos.mutateAsync({
          tipo_tela_id: Number(tipo),
          proveedor_id: proveedorId,
          costo_metro: costoNum ?? 0,
          ancho_cm: anchoNum,
          rollos: analisis.usadas.map((f) => ({ color: f.texto, metros: parseDecimal(f.cant) ?? 0, kg: parseDecimal(f.kg) ?? 0 })),
          cotizacion,
        });
        toast.success(`${plural(analisis.usadas.length, 'rollo ingresado', 'rollos ingresados')} de ${tipoElegido?.nombre ?? 'tela'}`);
      } else {
        await ingresarInsumos.mutateAsync({
          tipo_insumo_id: Number(tipo),
          proveedor_id: proveedorId,
          unidad,
          costo_unitario: costoNum ?? 0,
          items: analisis.usadas.map((f) => ({ detalle: f.texto, cantidad: parseDecimal(f.cant) ?? 0 })),
          cotizacion,
        });
        toast.success(`${plural(analisis.usadas.length, 'fila ingresada', 'filas ingresadas')} de ${tipoElegido?.nombre ?? 'insumo'}`);
      }
      if (!cotizacion) toast.warning('No se pudo obtener el dólar blue: el costo quedó guardado solo en pesos.');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const cerrar = () => (sucio && !guardando ? setDescartar(true) : onClose());

  const prefijoCodigo = prefijo(tipoElegido?.nombre, esTela ? 'TEL' : 'INS');
  // Tela: costo por metro × metros. Insumos: costo por unidad × cantidad.
  const costoTotal = (costoNum ?? 0) * analisis.metros;
  const venta = dolar.data?.venta;
  const costoValido = costoNum !== null && !Number.isNaN(costoNum) && costoNum > 0;
  const listas = analisis.usadas.length - analisis.errores.size;

  return (
    <>
      <Modal
        open={open}
        onClose={cerrar}
        width="lg"
        title={esTela ? 'Ingreso de rollos' : 'Ingreso de insumos'}
        description={esTela ? 'Los datos del lote valen para todos los rollos de la lista.' : 'Los datos del lote valen para todas las filas de la lista.'}
        footer={
          <>
            <p className="num order-last text-xs text-faint sm:order-none sm:mr-auto sm:self-center">
              {listas > 0 ? (
                <>
                  {esTela ? plural(listas, 'rollo', 'rollos') : plural(listas, 'fila', 'filas')}
                  {esTela ? (
                    <>
                      {analisis.metros > 0 && ` · ${formatNum(analisis.metros)} m`}
                      {analisis.kg > 0 && ` · ${formatNum(analisis.kg)} kg`}
                    </>
                  ) : (
                    ` · ${formatNum(analisis.metros)} ${unidad}`
                  )}
                  {costoTotal > 0 && ` · ${formatMoney(costoTotal)}`}
                  {costoTotal > 0 && venta && ` (${formatUsd(costoTotal / venta)})`}
                </>
              ) : (
                'Sin filas cargadas'
              )}
            </p>
            <Button onClick={cerrar}>Cancelar</Button>
            <Button variant="primary" type="submit" form="ingreso-form" loading={guardando}>
              {esTela ? 'Guardar rollos' : 'Guardar insumos'}
            </Button>
          </>
        }
      >
        <form id="ingreso-form" onSubmit={submit} noValidate className="flex flex-col gap-5">
          {/* Datos del lote */}
          <fieldset aria-label="Datos del lote" className="rounded-card border border-border p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">Datos del lote</span>
              <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => setNuevoTipo(true)} type="button">
                {esTela ? 'Nuevo tipo de tela' : 'Nuevo tipo de insumo'}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={esTela ? 'Tipo de tela' : 'Tipo de insumo'} error={intento ? errTipo : undefined} hint={tipoElegido ? detalleTipo(tipoElegido) || undefined : undefined}>
                {(p) => (
                  <Select {...p} value={tipo} onChange={(e) => setTipo(e.target.value)} disabled={tipos.isLoading}>
                    <option value="" disabled>
                      {tipos.isLoading ? 'Cargando tipos…' : tipos.data?.length ? 'Elegí un tipo' : 'Primero agregá un tipo'}
                    </option>
                    {tipos.data?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              {esTela ? (
                <Field label="Costo ($/m)" optional error={intento ? errCosto : undefined}>
                  {(p) => <Input {...p} value={costo} inputMode="decimal" autoComplete="off" placeholder="0" className="num" onChange={(e) => setCosto(decimalChars(e.target.value))} />}
                </Field>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Unidad">
                    {(p) => (
                      <Select {...p} value={unidad} onChange={(e) => setUnidad(e.target.value)}>
                        {UNIDADES.map((u) => (
                          <option key={u} value={u}>
                            {u[0].toUpperCase() + u.slice(1)}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Costo ($/u)" optional error={intento ? errCosto : undefined}>
                    {(p) => <Input {...p} value={costo} inputMode="decimal" autoComplete="off" placeholder="0" className="num" onChange={(e) => setCosto(decimalChars(e.target.value))} />}
                  </Field>
                </div>
              )}

              {esTela && (
                <Field label="Ancho (cm)" optional error={intento ? errAncho : undefined}>
                  {(p) => <Input {...p} value={ancho} inputMode="decimal" autoComplete="off" className="num" onChange={(e) => setAncho(decimalChars(e.target.value))} />}
                </Field>
              )}

              <div className={esTela ? undefined : 'sm:col-span-2'}>
                <Field label="Proveedor (del lote)" optional>
                  {(p) => (
                    <Select {...p} value={proveedor} onChange={(e) => setProveedor(e.target.value)} disabled={proveedores.isLoading}>
                      <option value="">{proveedores.isLoading ? 'Cargando…' : 'Sin proveedor'}</option>
                      <ProveedorOptions proveedores={proveedores.data ?? []} preferir={esTela ? /tela/ : /avio|insumo|merceria/} />
                    </Select>
                  )}
                </Field>
              </div>
            </div>

            {/* Cotización del dólar blue */}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-3 text-xs" aria-live="polite">
              {dolar.isLoading ? (
                <span className="text-faint">Buscando la cotización del dólar blue…</span>
              ) : dolar.data ? (
                <>
                  <span className="num text-muted">
                    Dólar blue venta <span className="text-ink">{formatMoney(dolar.data.venta)}</span>
                    {dolar.data.fecha && <span className="text-faint"> · {new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(dolar.data.fecha)}</span>}
                  </span>
                  {costoValido && venta && (
                    <span className="num font-medium text-ink">
                      = {formatUsd(costoNum / venta)} {esTela ? 'por metro' : 'por unidad'}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-warning">No se pudo obtener el dólar blue. Si guardás así, el costo queda solo en pesos.</span>
              )}
              <button
                type="button"
                onClick={() => dolar.refetch()}
                disabled={dolar.isFetching}
                className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded px-1.5 text-faint transition-colors hover:text-ink active:text-ink disabled:opacity-50 mouse:min-h-0 mouse:py-1"
              >
                <RefreshCw className={clsx('h-3.5 w-3.5', dolar.isFetching && 'animate-spin')} aria-hidden />
                Actualizar
              </button>
            </div>
          </fieldset>

          {/* Lista */}
          <section aria-labelledby="lista-ingreso">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 id="lista-ingreso" className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">
                {esTela ? 'Lista de rollos' : 'Lista de insumos'}
              </h3>
              <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => agregarFila()} type="button">
                Agregar fila
              </Button>
            </div>

            <div className={clsx('hidden gap-2 px-1 pb-1.5 text-xs text-faint sm:grid', esTela ? 'grid-cols-[28px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_88px]' : 'grid-cols-[28px_minmax(0,2fr)_minmax(0,1fr)_88px]')}>
              <span>#</span>
              <span>{esTela ? 'Color' : 'Detalle (color, medida…)'}</span>
              <span>{esTela ? 'Metros' : `Cantidad (${unidad})`}</span>
              {esTela && <span>Kg</span>}
              <span />
            </div>

            <ul ref={listaRef} className="flex flex-col gap-2">
              {filas.map((f, i) => {
                const e = intento ? analisis.errores.get(f.key) : undefined;
                return (
                  <li key={f.key} className="anim-rise rounded-control border border-border p-2.5 sm:border-0 sm:p-0">
                    <div className={clsx('grid grid-cols-2 gap-2 sm:items-center', esTela ? 'sm:grid-cols-[28px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_88px]' : 'sm:grid-cols-[28px_minmax(0,2fr)_minmax(0,1fr)_88px]')}>
                      <div className="col-span-2 flex items-center justify-between sm:contents">
                        <span className="num pl-1 text-xs text-faint">
                          <span className="sm:hidden">{esTela ? 'Rollo' : 'Fila'} </span>
                          {i + 1}
                        </span>
                        <div className="-my-1 flex justify-end sm:order-last sm:my-0">
                          <IconButton label={`Duplicar fila ${i + 1}`} onClick={() => agregarFila(f.key, f)} type="button">
                            <Copy className="h-4 w-4" />
                          </IconButton>
                          <IconButton label={`Quitar fila ${i + 1}`} tone="danger" onClick={() => quitarFila(f.key)} type="button">
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        </div>
                      </div>
                      <Input
                        data-fila={i}
                        aria-label={esTela ? `Color del rollo ${i + 1}` : `Detalle de la fila ${i + 1}`}
                        aria-invalid={e?.texto || undefined}
                        placeholder={esTela ? 'Color (ej: Azul)' : 'Detalle (opcional)'}
                        value={f.texto}
                        maxLength={esTela ? 60 : 100}
                        autoComplete="off"
                        onChange={(ev) => set(f.key, 'texto', ev.target.value)}
                        onKeyDown={(ev) => onEnter(ev, i, false)}
                        className="col-span-2 h-11 sm:col-span-1 mouse:h-9"
                      />
                      <Input
                        aria-label={esTela ? `Metros del rollo ${i + 1}` : `Cantidad de la fila ${i + 1}`}
                        aria-invalid={e?.cant || undefined}
                        placeholder={esTela ? 'Metros' : 'Cantidad'}
                        value={f.cant}
                        inputMode="decimal"
                        autoComplete="off"
                        onChange={(ev) => set(f.key, 'cant', decimalChars(ev.target.value))}
                        onKeyDown={(ev) => onEnter(ev, i, !esTela)}
                        className={clsx('num h-11 mouse:h-9', !esTela && 'col-span-2 sm:col-span-1')}
                      />
                      {esTela && (
                        <Input
                          aria-label={`Kg del rollo ${i + 1}`}
                          aria-invalid={e?.kg || undefined}
                          placeholder="Kg"
                          value={f.kg}
                          inputMode="decimal"
                          autoComplete="off"
                          onChange={(ev) => set(f.key, 'kg', decimalChars(ev.target.value))}
                          onKeyDown={(ev) => onEnter(ev, i, true)}
                          className="num h-11 mouse:h-9"
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {intento && errLista && (
              <p className="mt-2 text-xs text-negative" role="alert">
                {errLista}
              </p>
            )}
            <p className="mt-3 text-xs text-faint">
              Los códigos se generan solos al guardar, ej: <span className="num text-muted">{prefijoCodigo}-A1B2</span>. Enter pasa al siguiente campo.
            </p>
          </section>
        </form>
      </Modal>

      <TipoForm open={nuevoTipo} clase={clase} tipo={null} onClose={() => setNuevoTipo(false)} onGuardado={(id) => setTipo(String(id))} />
      <ConfirmDialog
        open={descartar}
        title="¿Descartar el ingreso?"
        message="Lo que cargaste en este formulario no se guarda."
        confirmLabel="Descartar"
        danger
        onConfirm={() => {
          setDescartar(false);
          onClose();
        }}
        onClose={() => setDescartar(false)}
      />
    </>
  );
}
