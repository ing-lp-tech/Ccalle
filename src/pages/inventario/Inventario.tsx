import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import clsx from 'clsx';
import { ChevronRight, PackagePlus, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, ErrorBlock, FiltroChip, IconButton, PageHeader, Panel, SearchInput, Skeleton } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { formatDate, formatMoney, formatNum, normalize, plural } from '../../lib/format';
import {
  useInsumos,
  useInsumosPapelera,
  usePapeleraItem,
  useRollos,
  useRollosPapelera,
  useTiposInsumo,
  useTiposTela,
  type Clase,
} from '../../services/inventario';
import type { Insumo, LoteInsumo, LoteTela, RolloTela } from '../../types';
import { formatUsd } from '../../services/cotizacion';
import { usePermisos } from '../../hooks/usePermisos';
import { ESTADOS, EstadoPill, PestanasInventario, detalleTipo, estadoInsumo, estadoRollo, type Estado } from './comun';
import { IngresoForm } from './IngresoForm';
import { ItemForm } from './ItemForm';
import { LoteForm } from './LoteForm';
import { TipoForm } from './TipoForm';
import { TiposModal } from './TiposModal';

type Item = RolloTela | Insumo;
type Lote = LoteTela | LoteInsumo;

const esRollo = (i: Item): i is RolloTela => 'color' in i;
const tipoIdDe = (i: Item) => (esRollo(i) ? i.lote.tipo_tela_id : i.lote.tipo_insumo_id);
const estadoDe = (i: Item): Estado => (esRollo(i) ? estadoRollo(i) : estadoInsumo(i));
const textoDe = (i: Item) => (esRollo(i) ? i.color : i.detalle ?? '');

export function Inventario() {
  const { pathname } = useLocation();
  const clase: Clase = pathname.startsWith('/inventario/insumos') ? 'insumo' : 'tela';
  return <Vista key={clase} clase={clase} />;
}

interface Grupo {
  tipoId: number;
  nombre: string;
  detalle: string;
  items: Item[];
  lotes: { lote: Lote; items: Item[] }[];
}

function Vista({ clase }: { clase: Clase }) {
  const esTela = clase === 'tela';
  const rollos = useRollos();
  const insumos = useInsumos();
  const rollosPapelera = useRollosPapelera();
  const insumosPapelera = useInsumosPapelera();
  const tiposTela = useTiposTela();
  const tiposInsumo = useTiposInsumo();
  const query = esTela ? rollos : insumos;
  const tipos = esTela ? tiposTela : tiposInsumo;
  const enPapelera = esTela ? rollosPapelera : insumosPapelera;
  const moverPapelera = usePapeleraItem(clase);
  // Con permiso de solo ver: se mira el stock pero no se ingresa ni se cambia nada.
  const editable = usePermisos().puede('inventario', 'editar');

  const [params, setParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<Estado | null>(null);
  const [abiertos, setAbiertos] = useState<Set<number>>(new Set());
  const [ingresoOpen, setIngresoOpen] = useState(false);
  const [tiposOpen, setTiposOpen] = useState(false);
  const [nuevoTipoOpen, setNuevoTipoOpen] = useState(false);
  const [editItem, setEditItem] = useState<Item | null>(null);
  const [editLote, setEditLote] = useState<Lote | null>(null);
  const [aBorrar, setABorrar] = useState<Item | null>(null);

  const lista = useMemo<Item[]>(() => (query.data ?? []) as Item[], [query.data]);

  // Acceso directo "Ingresar rollos" del ícono de la app instalada (?ingresar=1)
  useEffect(() => {
    if (params.get('ingresar') === '1' && editable) {
      setIngresoOpen(true);
      params.delete('ingresar');
      setParams(params, { replace: true });
    }
  }, [params, setParams, editable]);

  const porBusqueda = useMemo(() => {
    const q = normalize(busqueda.trim());
    if (!q) return lista;
    return lista.filter((i) => {
      const lote = i.lote;
      const texto = [i.codigo, textoDe(i), lote.tipo?.nombre, lote.tipo?.composicion, lote.proveedor?.nombre_comercial].filter(Boolean).join(' ');
      return normalize(texto).includes(q);
    });
  }, [lista, busqueda]);

  const conteoEstados = useMemo(() => {
    const m = new Map<Estado, number>();
    porBusqueda.forEach((i) => m.set(estadoDe(i), (m.get(estadoDe(i)) ?? 0) + 1));
    return m;
  }, [porBusqueda]);

  const visibles = useMemo(() => (estadoFiltro ? porBusqueda.filter((i) => estadoDe(i) === estadoFiltro) : porBusqueda), [porBusqueda, estadoFiltro]);

  // Agrupado por tipo → lote (más nuevo primero) → filas en el orden en que se cargaron.
  const grupos = useMemo<Grupo[]>(() => {
    const m = new Map<number, Grupo>();
    visibles.forEach((i) => {
      const id = tipoIdDe(i);
      let g = m.get(id);
      if (!g) {
        g = { tipoId: id, nombre: i.lote.tipo?.nombre ?? '—', detalle: detalleTipo(i.lote.tipo), items: [], lotes: [] };
        m.set(id, g);
      }
      g.items.push(i);
      let l = g.lotes.find((x) => x.lote.id === i.lote_id);
      if (!l) {
        l = { lote: i.lote, items: [] };
        g.lotes.push(l);
      }
      l.items.push(i);
    });
    const res = [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
    res.forEach((g) => {
      g.lotes.sort((a, b) => b.lote.created_at.localeCompare(a.lote.created_at) || b.lote.id - a.lote.id);
      g.lotes.forEach((l) => l.items.sort((a, b) => a.id - b.id));
    });
    return res;
  }, [visibles]);

  const filtrando = busqueda.trim() !== '' || estadoFiltro !== null;

  // Al buscar o filtrar se abren todos los grupos que coinciden.
  useEffect(() => {
    if (filtrando) setAbiertos(new Set(grupos.map((g) => g.tipoId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda, estadoFiltro]);

  const toggle = (id: number) =>
    setAbiertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // Lotes por tipo (activos + papelera): un tipo con ingresos no se puede borrar.
  const usoPorTipo = useMemo(() => {
    const lotes = new Map<number, Set<number>>();
    [...lista, ...((enPapelera.data ?? []) as Item[])].forEach((i) => {
      const id = tipoIdDe(i);
      lotes.set(id, (lotes.get(id) ?? new Set()).add(i.lote_id));
    });
    return new Map([...lotes].map(([k, v]) => [k, v.size]));
  }, [lista, enPapelera.data]);

  const itemsPorLote = useMemo(() => {
    const m = new Map<number, number>();
    lista.forEach((i) => m.set(i.lote_id, (m.get(i.lote_id) ?? 0) + 1));
    return m;
  }, [lista]);

  const cerrarIngreso = useCallback(() => setIngresoOpen(false), []);

  const confirmarPapelera = async () => {
    if (!aBorrar) return;
    const it = aBorrar;
    try {
      await moverPapelera.mutateAsync({ id: it.id, enviar: true });
      setABorrar(null);
      setEditItem(null);
      toast(`${it.codigo} se movió a la papelera`, {
        action: {
          label: 'Deshacer',
          onClick: () => moverPapelera.mutate({ id: it.id, enviar: false }, { onError: (e) => toast.error(errorMessage(e)) }),
        },
      });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  // ---------- Resumen del encabezado ----------
  const conStock = lista.filter((i) => estadoDe(i) !== 'agotado');
  let subtitulo: string;
  if (query.isLoading) subtitulo = 'Cargando…';
  else if (query.isError) subtitulo = 'Control de telas e insumos';
  else if (esTela) {
    const rs = conStock as RolloTela[];
    const kg = rs.reduce((s, r) => s + r.kg_disponible, 0);
    const m = rs.reduce((s, r) => s + r.metros_disponible, 0);
    subtitulo = `${plural(rs.length, 'rollo con stock', 'rollos con stock')} · ${formatNum(kg, 1)} kg · ${formatNum(m)} m disponibles`;
  } else {
    subtitulo = `${plural(conStock.length, 'insumo con stock', 'insumos con stock')} · ${plural(tipos.data?.length ?? 0, 'tipo', 'tipos')}`;
  }

  const sinTipos = !tipos.isLoading && (tipos.data?.length ?? 0) === 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inventario"
        subtitle={subtitulo}
        actions={
          editable && (
          <>
            <Button icon={<Tags className="h-4 w-4" />} onClick={() => setTiposOpen(true)}>
              {esTela ? 'Tipos de tela' : 'Tipos de insumo'}
            </Button>
            <Button variant="primary" icon={<PackagePlus className="h-4 w-4" />} onClick={() => setIngresoOpen(true)}>
              {esTela ? 'Ingresar rollos' : 'Ingresar insumos'}
            </Button>
          </>
          )
        }
      />

      <PestanasInventario telas={rollos.data?.length} insumos={insumos.data?.length} />

      <Panel>
        {(query.isLoading || lista.length > 0) && (
        <div className="flex flex-col gap-3 border-b border-border p-3 md:flex-row md:items-center">
          <SearchInput
            value={busqueda}
            onChange={setBusqueda}
            placeholder={esTela ? 'Buscar tela por código, tipo, color…' : 'Buscar insumo por código, tipo, detalle…'}
            label={esTela ? 'Buscar rollos' : 'Buscar insumos'}
            className="md:w-[320px] md:flex-none"
          />
          <div className="scroll-x -mx-3 flex gap-1.5 px-3 md:mx-0 md:px-0" role="group" aria-label="Filtrar por estado">
            <FiltroChip activo={estadoFiltro === null} onClick={() => setEstadoFiltro(null)} label="Todos" count={porBusqueda.length} />
            {ESTADOS.map((e) => (
              <FiltroChip key={e.key} activo={estadoFiltro === e.key} onClick={() => setEstadoFiltro(estadoFiltro === e.key ? null : e.key)} label={e.label} count={conteoEstados.get(e.key) ?? 0} />
            ))}
          </div>
        </div>
        )}

        {query.isError ? (
          <ErrorBlock message={`No se pudo cargar el inventario. ${errorMessage(query.error)}`} onRetry={() => query.refetch()} />
        ) : query.isLoading ? (
          <Cargando />
        ) : lista.length === 0 ? (
          <Vacio
            titulo={sinTipos ? (esTela ? 'Primero registrá los tipos de tela' : 'Primero registrá los tipos de insumo') : esTela ? 'Todavía no ingresaron rollos' : 'Todavía no ingresaron insumos'}
            texto={
              sinTipos
                ? esTela
                  ? 'Cada tela que compres va a tener un tipo, ej: Gabardina, Jersey, Frisa. Con el tipo cargado ya podés ingresar sus rollos.'
                  : 'Ej: Botones, Cierres, Hilos, Etiquetas. Con el tipo cargado ya podés ingresar el insumo.'
                : esTela
                  ? 'Cargá cada compra como un lote: tipo, costo, ancho y proveedor, y abajo un rollo por fila con su color, metros y kg.'
                  : 'Cargá cada compra como un lote: tipo, unidad, costo y proveedor, y abajo una fila por variante con su cantidad.'
            }
            accion={
              !editable ? null : sinTipos ? (
                <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setNuevoTipoOpen(true)}>
                  {esTela ? 'Nuevo tipo de tela' : 'Nuevo tipo de insumo'}
                </Button>
              ) : (
                <Button variant="primary" icon={<PackagePlus className="h-4 w-4" />} onClick={() => setIngresoOpen(true)}>
                  {esTela ? 'Ingresar rollos' : 'Ingresar insumos'}
                </Button>
              )
            }
          />
        ) : grupos.length === 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-8 text-sm text-muted md:px-6">
            <span>{busqueda.trim() ? `Nada coincide con “${busqueda.trim()}”.` : 'No hay nada en este estado.'}</span>
            <button
              className="font-medium text-ink underline-offset-4 hover:underline"
              onClick={() => {
                setBusqueda('');
                setEstadoFiltro(null);
              }}
            >
              Ver todo
            </button>
          </div>
        ) : (
          <>
            <ul>
              {grupos.map((g, gi) => {
                const abierto = abiertos.has(g.tipoId) || grupos.length === 1;
                return (
                  <li key={g.tipoId} className={clsx(gi > 0 && 'border-t border-rule')}>
                    <GrupoCabecera grupo={g} abierto={abierto} onToggle={() => toggle(g.tipoId)} unico={grupos.length === 1} />
                    {abierto && (
                      <div className="anim-fade flex flex-col gap-3 px-3 pb-4 md:px-6">
                        {g.lotes.map(({ lote, items }) => (
                          <LoteBloque key={lote.id} lote={lote} items={items} onEditar={setEditItem} onEditarLote={setEditLote} onPapelera={setABorrar} editable={editable} />
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {filtrando && (
              <p className="num border-t border-rule px-5 py-3 text-xs text-faint md:px-6">
                Mostrando {visibles.length} de {lista.length}
              </p>
            )}
          </>
        )}
      </Panel>

      <IngresoForm open={ingresoOpen} clase={clase} onClose={cerrarIngreso} />
      <TiposModal open={tiposOpen} clase={clase} onClose={() => setTiposOpen(false)} usoPorTipo={usoPorTipo} />
      <TipoForm open={nuevoTipoOpen} clase={clase} tipo={null} onClose={() => setNuevoTipoOpen(false)} />
      <ItemForm open={editItem !== null} clase={clase} item={editItem} soloLectura={!editable} onClose={() => setEditItem(null)} onPapelera={setABorrar} onEditarLote={(i) => setEditLote(i.lote)} />
      <LoteForm open={editLote !== null} clase={clase} lote={editLote} cantidad={editLote ? itemsPorLote.get(editLote.id) ?? 0 : 0} onClose={() => setEditLote(null)} />
      <ConfirmDialog
        open={aBorrar !== null}
        title="¿Enviar a la papelera?"
        message={
          <>
            <span className="num text-ink">{aBorrar?.codigo}</span>
            {aBorrar && textoDe(aBorrar) ? ` (${textoDe(aBorrar)})` : ''} deja de contar en el stock. Podés restaurarlo desde la Papelera.
          </>
        }
        confirmLabel="Enviar a papelera"
        danger
        loading={moverPapelera.isPending}
        onConfirm={confirmarPapelera}
        onClose={() => setABorrar(null)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------
// Cabecera de cada tipo: nombre, cuántos rollos y el total disponible.
// ---------------------------------------------------------------------
function GrupoCabecera({ grupo, abierto, onToggle, unico }: { grupo: Grupo; abierto: boolean; onToggle: () => void; unico: boolean }) {
  const { items } = grupo;
  let resumen: string;
  let principal: string;
  let secundario: string | null = null;

  if (esRollo(items[0])) {
    const rs = items as RolloTela[];
    const colores = new Set(rs.map((r) => normalize(r.color.trim()))).size;
    resumen = `${plural(rs.length, 'rollo', 'rollos')} · ${plural(colores, 'color', 'colores')}`;
    const kg = rs.reduce((s, r) => s + r.kg_disponible, 0);
    const m = rs.reduce((s, r) => s + r.metros_disponible, 0);
    // Se muestran primero los kg; si la tela se cargó solo por metros, los metros.
    const totalKg = rs.reduce((s, r) => s + r.kg, 0);
    const totalM = rs.reduce((s, r) => s + r.metros, 0);
    if (totalKg > 0) {
      principal = `${formatNum(kg, 1)} kg`;
      if (totalM > 0) secundario = `${formatNum(m)} m`;
    } else {
      principal = `${formatNum(m)} m`;
    }
    if (kg <= 0 && m <= 0) principal = 'Agotado';
  } else {
    const is = items as Insumo[];
    resumen = `${plural(is.length, 'fila', 'filas')} · ${plural(grupo.lotes.length, 'ingreso', 'ingresos')}`;
    const porUnidad = new Map<string, number>();
    is.forEach((i) => porUnidad.set(i.lote.unidad, (porUnidad.get(i.lote.unidad) ?? 0) + i.cantidad_disponible));
    const orden = [...porUnidad].sort((a, b) => b[1] - a[1]);
    principal = orden[0][1] > 0 ? `${formatNum(orden[0][1])} ${orden[0][0]}` : 'Agotado';
    if (orden.length > 1) secundario = orden.slice(1).map(([u, n]) => `${formatNum(n)} ${u}`).join(' · ');
  }

  return (
    <button
      onClick={onToggle}
      disabled={unico}
      aria-expanded={abierto}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-100 hover:bg-raised/60 active:bg-raised disabled:cursor-default disabled:hover:bg-transparent md:px-6"
    >
      <ChevronRight className={clsx('h-4 w-4 flex-none text-faint transition-transform duration-200', abierto && 'rotate-90', unico && 'invisible')} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{grupo.nombre}</span>
        <span className="mt-0.5 block truncate text-[13px] text-faint">
          {resumen}
          {grupo.detalle && <span className="hidden sm:inline"> · {grupo.detalle}</span>}
        </span>
      </span>
      <span className="flex-none text-right">
        <span className={clsx('num block font-condensed text-xl font-semibold leading-6', principal === 'Agotado' ? 'text-faint' : 'text-ink')}>{principal}</span>
        {principal !== 'Agotado' && <span className="num block text-xs text-faint">{secundario ? `${secundario} · disp.` : 'disponible'}</span>}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------
// Un lote (un ingreso) con sus rollos o insumos.
// ---------------------------------------------------------------------
/** " (US$ 2,52)" si el lote tiene cotización guardada. */
const usd = (n: number | null) => (n ? ` (${formatUsd(n)})` : '');

const COLS_TELA = 'xl:grid-cols-[96px_minmax(0,1fr)_140px_140px_96px_88px]';
const COLS_INSUMO = 'xl:grid-cols-[96px_minmax(0,1fr)_200px_96px_88px]';

function LoteBloque({
  lote,
  items,
  onEditar,
  onEditarLote,
  onPapelera,
  editable,
}: {
  lote: Lote;
  items: Item[];
  onEditar: (i: Item) => void;
  onEditarLote: (l: Lote) => void;
  onPapelera: (i: Item) => void;
  editable: boolean;
}) {
  const tela = 'costo_metro' in lote;
  const partes = tela
    ? [lote.proveedor?.nombre_comercial, lote.costo_metro ? `${formatMoney(lote.costo_metro)}/m${usd(lote.costo_metro_usd)}` : null, lote.ancho_cm ? `${formatNum(lote.ancho_cm)} cm de ancho` : null]
    : [lote.proveedor?.nombre_comercial, lote.costo_unitario ? `${formatMoney(lote.costo_unitario)} c/u${usd(lote.costo_unitario_usd)}` : null];
  const cols = tela ? COLS_TELA : COLS_INSUMO;

  return (
    <div className="overflow-hidden rounded-control border border-border">
      <div className="flex items-center gap-2 border-b border-rule bg-raised/50 py-1 pl-3 pr-1">
        <p className="min-w-0 flex-1 truncate text-xs text-faint">
          <span className="num font-medium text-muted">Ingreso {formatDate(lote.created_at)}</span>
          {partes.filter(Boolean).map((p) => (
            <span key={p}> · {p}</span>
          ))}
        </p>
        {editable ? (
          <IconButton label={`Editar lote del ${formatDate(lote.created_at)}`} onClick={() => onEditarLote(lote)}>
            <Pencil className="h-3.5 w-3.5" />
          </IconButton>
        ) : (
          <span className="h-8" />
        )}
      </div>

      {/* Encabezados (pantallas anchas) */}
      <div className={clsx('hidden gap-3 px-3 pt-2 text-xs text-faint xl:grid', cols)}>
        <span>Código</span>
        <span>{tela ? 'Color' : 'Detalle'}</span>
        {tela ? (
          <>
            <span className="text-right">Metros disp.</span>
            <span className="text-right">Kg disp.</span>
          </>
        ) : (
          <span className="text-right">Disponible</span>
        )}
        <span className="pl-2">Estado</span>
        <span />
      </div>

      <ul>
        {items.map((i, idx) => {
          const estado = estadoDe(i);
          const agotado = estado === 'agotado';
          return (
            <li key={i.id} className={clsx(idx > 0 && 'border-t border-rule xl:border-0')}>
              {/* Pantallas anchas: tabla */}
              <div onClick={() => onEditar(i)} className={clsx('group hidden cursor-pointer items-center gap-3 px-3 py-1.5 text-sm transition-colors duration-100 hover:bg-raised/60 xl:grid', cols)}>
                <span className="num text-xs text-muted">{i.codigo}</span>
                <span className={clsx('truncate', agotado ? 'text-faint' : 'text-ink')}>{textoDe(i) || <span className="text-faint">—</span>}</span>
                {esRollo(i) ? (
                  <>
                    <Cantidad disp={i.metros_disponible} total={i.metros} sufijo="m" apagado={agotado} />
                    <Cantidad disp={i.kg_disponible} total={i.kg} sufijo="kg" apagado={agotado} />
                  </>
                ) : (
                  <Cantidad disp={i.cantidad_disponible} total={i.cantidad} sufijo={i.lote.unidad} apagado={agotado} />
                )}
                <span className="pl-2">
                  <EstadoPill estado={estado} />
                </span>
                <span className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  {editable && (
                  <>
                  <IconButton label={`Editar ${i.codigo}`} onClick={() => onEditar(i)}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                  <IconButton label={`Enviar ${i.codigo} a la papelera`} tone="danger" onClick={() => onPapelera(i)}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                  </>
                  )}
                </span>
              </div>

              {/* Teléfono, tablet y PC chica: lista de dos líneas */}
              <button onClick={() => onEditar(i)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-raised xl:hidden">
                <span className="min-w-0 flex-1">
                  <span className={clsx('block truncate', agotado ? 'text-faint' : 'text-ink')}>{textoDe(i) || 'Sin detalle'}</span>
                  <span className="num mt-0.5 block truncate text-[13px] text-faint">
                    {i.codigo} · {esRollo(i) ? [i.metros > 0 ? `${formatNum(i.metros_disponible)} m` : null, i.kg > 0 ? `${formatNum(i.kg_disponible)} kg` : null].filter(Boolean).join(' · ') : `${formatNum(i.cantidad_disponible)} ${i.lote.unidad}`}
                  </span>
                </span>
                <EstadoPill estado={estado} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Cantidad({ disp, total, sufijo, apagado }: { disp: number; total: number; sufijo: string; apagado: boolean }) {
  if (total === 0) return <span className="text-right text-faint">—</span>;
  return (
    <span className="num truncate text-right">
      <span className={apagado ? 'text-faint' : 'text-ink'}>{formatNum(disp)}</span>
      <span className="text-faint">
        {' '}
        / {formatNum(total)} {sufijo}
      </span>
    </span>
  );
}

function Vacio({ titulo, texto, accion }: { titulo: string; texto: string; accion: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 px-5 py-10 md:px-6">
      <div className="max-w-[60ch]">
        <p className="text-base font-medium">{titulo}</p>
        <p className="mt-1 text-sm text-muted">{texto}</p>
      </div>
      {accion}
    </div>
  );
}

function Cargando() {
  return (
    <ul aria-label="Cargando inventario">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className={clsx('flex items-center gap-4 px-4 py-4 md:px-6', i > 0 && 'border-t border-rule')}>
          <span className="flex-1">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="mt-1.5 h-3 w-28" />
          </span>
          <span className="flex flex-col items-end">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="mt-1.5 h-3 w-12" />
          </span>
        </li>
      ))}
    </ul>
  );
}
