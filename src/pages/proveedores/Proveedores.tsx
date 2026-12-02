import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import clsx from 'clsx';
import { ChevronRight, Mail, MessageCircle, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, ErrorBlock, FiltroChip, IconButton, PageHeader, Panel, Pill, SearchInput, Skeleton } from '../../components/ui';
import { errorMessage } from '../../lib/supabase';
import { formatDate, formatPhone, normalize, plural } from '../../lib/format';
import { usePermisos } from '../../hooks/usePermisos';
import { useProveedores, useProveedoresPapelera, usePapeleraProveedor, useTiposProveedor } from '../../services/proveedores';
import type { Proveedor } from '../../types';
import { ProveedorForm } from './ProveedorForm';
import { TiposModal } from './TiposModal';

export function Proveedores() {
  const proveedores = useProveedores();
  const papelera = useProveedoresPapelera();
  const tipos = useTiposProveedor();
  const moverPapelera = usePapeleraProveedor();
  // Con permiso de solo ver: se puede mirar y contactar, pero no cargar ni cambiar.
  const editable = usePermisos().puede('proveedores', 'editar');

  const [params, setParams] = useSearchParams();
  const [busqueda, setBusqueda] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Proveedor | null>(null);
  const [tiposOpen, setTiposOpen] = useState(false);
  const [aBorrar, setABorrar] = useState<Proveedor | null>(null);

  const lista = useMemo(() => proveedores.data ?? [], [proveedores.data]);

  // Acceso directo "Nuevo proveedor" del ícono de la app instalada (?nuevo=1)
  useEffect(() => {
    if (params.get('nuevo') === '1' && editable) {
      setEditando(null);
      setFormOpen(true);
      params.delete('nuevo');
      setParams(params, { replace: true });
    }
  }, [params, setParams, editable]);

  const porBusqueda = useMemo(() => {
    const q = normalize(busqueda.trim());
    if (!q) return lista;
    const digits = q.replace(/\D+/g, '');
    return lista.filter(
      (p) =>
        normalize(p.nombre_comercial).includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q) ||
        normalize(p.direccion ?? '').includes(q) ||
        (digits.length >= 3 && (p.telefono ?? '').includes(digits)),
    );
  }, [lista, busqueda]);

  const visibles = useMemo(() => (tipoFiltro === null ? porBusqueda : porBusqueda.filter((p) => p.tipo_id === tipoFiltro)), [porBusqueda, tipoFiltro]);

  // Cantidad por tipo dentro de la búsqueda actual (para los filtros).
  const conteoTipos = useMemo(() => {
    const m = new Map<number, number>();
    porBusqueda.forEach((p) => m.set(p.tipo_id, (m.get(p.tipo_id) ?? 0) + 1));
    return m;
  }, [porBusqueda]);

  // Uso total por tipo (activos + papelera): un tipo en uso no se puede borrar.
  const usoPorTipo = useMemo(() => {
    const m = new Map<number, number>();
    [...lista, ...(papelera.data ?? [])].forEach((p) => m.set(p.tipo_id, (m.get(p.tipo_id) ?? 0) + 1));
    return m;
  }, [lista, papelera.data]);

  const abrirNuevo = () => {
    setEditando(null);
    setFormOpen(true);
  };
  const abrirEditar = (p: Proveedor) => {
    setEditando(p);
    setFormOpen(true);
  };
  const cerrarForm = useCallback(() => setFormOpen(false), []);

  const confirmarPapelera = async () => {
    if (!aBorrar) return;
    const p = aBorrar;
    try {
      await moverPapelera.mutateAsync({ id: p.id, enviar: true });
      setABorrar(null);
      setFormOpen(false);
      toast(`${p.nombre_comercial} se movió a la papelera`, {
        action: {
          label: 'Deshacer',
          onClick: () =>
            moverPapelera.mutate(
              { id: p.id, enviar: false },
              { onError: (e) => toast.error(errorMessage(e)) },
            ),
        },
      });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const filtrando = busqueda.trim() !== '' || tipoFiltro !== null;
  const tiposConUso = (tipos.data ?? []).filter((t) => (conteoTipos.get(t.id) ?? 0) > 0 || t.id === tipoFiltro);

  const subtitulo = proveedores.isLoading
    ? 'Cargando…'
    : proveedores.isError
      ? 'Telas, avíos, talleres y servicios externos'
      : `${plural(lista.length, 'proveedor activo', 'proveedores activos')} · ${plural(tipos.data?.length ?? 0, 'tipo', 'tipos')}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Proveedores"
        subtitle={subtitulo}
        actions={
          editable && (
          <>
            <Button icon={<Tags className="h-4 w-4" />} onClick={() => setTiposOpen(true)}>
              Tipos
            </Button>
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={abrirNuevo}>
              Nuevo proveedor
            </Button>
          </>
          )
        }
      />

      <Panel>
        {/* Búsqueda y filtro por tipo */}
        <div className="flex flex-col gap-3 border-b border-border p-3 xl:flex-row xl:items-start">
          <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar nombre, código, teléfono…" label="Buscar proveedores" className="xl:w-[320px] xl:flex-none" />

          <div className="scroll-x -mx-3 flex gap-1.5 px-3 xl:mx-0 xl:flex-wrap xl:overflow-visible xl:px-0" role="group" aria-label="Filtrar por tipo">
            <FiltroChip activo={tipoFiltro === null} onClick={() => setTipoFiltro(null)} label="Todos" count={porBusqueda.length} />
            {tiposConUso.map((t) => (
              <FiltroChip key={t.id} activo={tipoFiltro === t.id} onClick={() => setTipoFiltro(tipoFiltro === t.id ? null : t.id)} label={t.nombre} count={conteoTipos.get(t.id) ?? 0} />
            ))}
          </div>
        </div>

        {proveedores.isError ? (
          <ErrorBlock message={`No se pudieron cargar los proveedores. ${errorMessage(proveedores.error)}`} onRetry={() => proveedores.refetch()} />
        ) : proveedores.isLoading ? (
          <Cargando />
        ) : lista.length === 0 ? (
          <div className="flex flex-col items-start gap-4 px-5 py-10 md:px-6">
            <div>
              <p className="text-base font-medium">Todavía no hay proveedores cargados</p>
              <p className="mt-1 text-sm text-muted">Empezá por los de telas y los talleres con los que trabajás todas las semanas.</p>
            </div>
            {editable && (
              <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={abrirNuevo}>
                Agregar el primero
              </Button>
            )}
          </div>
        ) : visibles.length === 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-8 text-sm text-muted md:px-6">
            <span>{busqueda.trim() ? `Ningún proveedor coincide con “${busqueda.trim()}”.` : 'No hay proveedores de este tipo.'}</span>
            <button
              className="font-medium text-ink underline-offset-4 hover:underline"
              onClick={() => {
                setBusqueda('');
                setTipoFiltro(null);
              }}
            >
              Ver todos
            </button>
          </div>
        ) : (
          <>
            <Tabla filas={visibles} onEditar={abrirEditar} onPapelera={setABorrar} editable={editable} />
            <ListaMovil filas={visibles} onEditar={abrirEditar} />
            {filtrando && (
              <p className="num border-t border-rule px-5 py-3 text-xs text-faint md:px-6">
                Mostrando {visibles.length} de {lista.length}
              </p>
            )}
          </>
        )}
      </Panel>

      <ProveedorForm open={formOpen} proveedor={editando} existentes={lista} onClose={cerrarForm} onPapelera={setABorrar} soloLectura={!editable} />
      <TiposModal open={tiposOpen} onClose={() => setTiposOpen(false)} usoPorTipo={usoPorTipo} />
      <ConfirmDialog
        open={aBorrar !== null}
        title="¿Enviar a la papelera?"
        message={
          <>
            <span className="text-ink">{aBorrar?.nombre_comercial}</span> deja de aparecer en la lista. Podés restaurarlo desde la Papelera cuando quieras.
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

function whatsapp(tel: string) {
  return `https://wa.me/${tel}`;
}

// ---------- Escritorio y tablet: tabla ----------
function Tabla({ filas, onEditar, onPapelera, editable }: { filas: Proveedor[]; onEditar: (p: Proveedor) => void; onPapelera: (p: Proveedor) => void; editable: boolean }) {
  return (
    <div className="hidden xl:block">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-left text-xs text-faint">
            <th className="h-10 w-[26%] pl-6 pr-3 font-normal">Proveedor</th>
            <th className="w-[15%] px-3 font-normal">Tipo</th>
            <th className="w-[20%] px-3 font-normal">Contacto</th>
            <th className="px-3 font-normal">Dirección</th>
            <th className="w-[104px] px-3 text-right font-normal">Alta</th>
            <th className="w-[196px] pl-3 pr-4 mouse:w-[164px]">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((p) => (
            <tr key={p.id} onClick={() => onEditar(p)} className="group cursor-pointer border-t border-rule transition-colors duration-100 hover:bg-raised/60">
              <td className="py-3 pl-6 pr-3">
                <span className="block truncate font-medium text-ink">{p.nombre_comercial}</span>
                <span className="num mt-0.5 block text-xs text-faint">{p.codigo}</span>
              </td>
              <td className="px-3">
                <Pill className="max-w-full">
                  <span className="truncate">{p.tipo?.nombre ?? '—'}</span>
                </Pill>
              </td>
              <td className="px-3">
                {p.telefono || p.email ? (
                  <>
                    <span className="num block truncate text-muted">{p.telefono ? formatPhone(p.telefono) : <span className="text-faint">—</span>}</span>
                    {p.email && <span className="mt-0.5 block truncate text-xs text-faint">{p.email}</span>}
                  </>
                ) : (
                  <span className="text-faint">—</span>
                )}
              </td>
              <td className="px-3">
                <span className="block truncate text-muted" title={p.direccion ?? undefined}>
                  {p.direccion ?? <span className="text-faint">—</span>}
                </span>
              </td>
              <td className="num px-3 text-right text-muted">{formatDate(p.created_at)}</td>
              <td className="pl-3 pr-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-1">
                  {p.telefono ? (
                    <a
                      href={whatsapp(p.telefono)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp a ${p.nombre_comercial}`}
                      title="WhatsApp"
                      className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-control text-faint transition-colors hover:bg-positive-bg hover:text-positive active:bg-positive-bg active:text-positive mouse:h-8 mouse:w-8"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  ) : (
                    <span className="w-10 flex-none mouse:w-8" />
                  )}
                  {p.email ? (
                    <a
                      href={`mailto:${p.email}`}
                      aria-label={`Email a ${p.nombre_comercial}`}
                      title="Email"
                      className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-control text-faint transition-colors hover:bg-raised hover:text-ink active:bg-raised mouse:h-8 mouse:w-8"
                    >
                      <Mail className="h-4 w-4" />
                    </a>
                  ) : (
                    <span className="w-10 flex-none mouse:w-8" />
                  )}
                  {editable ? (
                    <>
                      <IconButton label={`Editar ${p.nombre_comercial}`} onClick={() => onEditar(p)}>
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton label={`Enviar ${p.nombre_comercial} a la papelera`} tone="danger" onClick={() => onPapelera(p)}>
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </>
                  ) : (
                    <span className="w-[84px] flex-none mouse:w-[68px]" />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Teléfono: filas de dos líneas ----------
function ListaMovil({ filas, onEditar }: { filas: Proveedor[]; onEditar: (p: Proveedor) => void }) {
  return (
    <ul className="xl:hidden">
      {filas.map((p, i) => (
        <li key={p.id} className={clsx('flex items-center', i > 0 && 'border-t border-rule')}>
          <button onClick={() => onEditar(p)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left active:bg-raised">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{p.nombre_comercial}</span>
              <span className="mt-0.5 block truncate text-[13px] text-faint">
                <span className="num">{p.codigo}</span> · {p.tipo?.nombre ?? '—'}
                {p.telefono && <span className="num"> · {formatPhone(p.telefono)}</span>}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 flex-none text-faint" aria-hidden />
          </button>
          {p.telefono ? (
            <a
              href={whatsapp(p.telefono)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp a ${p.nombre_comercial}`}
              className="mr-2 flex h-11 w-11 flex-none items-center justify-center rounded-control text-faint active:bg-positive-bg active:text-positive"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
          ) : (
            <span className="mr-2 w-11 flex-none" aria-hidden />
          )}
        </li>
      ))}
    </ul>
  );
}

function Cargando() {
  return (
    <ul aria-label="Cargando proveedores">
      {[0, 1, 2, 3, 4].map((i) => (
        <li key={i} className={clsx('flex items-center gap-6 px-4 py-3 md:px-6', i > 0 && 'border-t border-rule')}>
          <span className="flex-1">
            <Skeleton className="h-4 w-48 max-w-full" />
            <Skeleton className="mt-1.5 h-3 w-24" />
          </span>
          <Skeleton className="hidden h-[22px] w-24 xl:block" />
          <Skeleton className="hidden h-4 w-32 xl:block" />
        </li>
      ))}
    </ul>
  );
}
