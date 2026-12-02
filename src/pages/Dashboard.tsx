import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';
import { MODULOS } from '../config/modules';
import { ErrorBlock, PageHeader, Panel, Skeleton } from '../components/ui';
import { errorMessage } from '../lib/supabase';
import { formatNum, formatRelative, plural } from '../lib/format';
import { useProveedores, useProveedoresPapelera } from '../services/proveedores';
import { useInsumos, useInsumosPapelera, useRollos, useRollosPapelera } from '../services/inventario';
import { estadoInsumo, estadoRollo } from './inventario/comun';
import { usePermisos } from '../hooks/usePermisos';
import { AvisoInstalar } from '../components/InstalarApp';

const hoy = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

export function Dashboard() {
  const proveedores = useProveedores();
  const papelera = useProveedoresPapelera();
  const rollos = useRollos();
  const insumos = useInsumos();
  const rollosPapelera = useRollosPapelera();
  const insumosPapelera = useInsumosPapelera();
  const lista = useMemo(() => proveedores.data ?? [], [proveedores.data]);

  // ---------- Inventario ----------
  const rollosConStock = useMemo(() => (rollos.data ?? []).filter((r) => estadoRollo(r) !== 'agotado'), [rollos.data]);
  const insumosConStock = useMemo(() => (insumos.data ?? []).filter((i) => estadoInsumo(i) !== 'agotado'), [insumos.data]);
  const kgDisp = rollosConStock.reduce((s, r) => s + r.kg_disponible, 0);
  const mDisp = rollosConStock.reduce((s, r) => s + r.metros_disponible, 0);

  // Tela disponible por tipo (kg; si un tipo se carga solo por metros, metros).
  const telaPorTipo = useMemo(() => {
    const m = new Map<number, { nombre: string; kg: number; metros: number }>();
    rollosConStock.forEach((r) => {
      const cur = m.get(r.lote.tipo_tela_id) ?? { nombre: r.lote.tipo?.nombre ?? '—', kg: 0, metros: 0 };
      cur.kg += r.kg_disponible;
      cur.metros += r.metros_disponible;
      m.set(r.lote.tipo_tela_id, cur);
    });
    return [...m.values()].sort((a, b) => b.kg - a.kg || b.metros - a.metros);
  }, [rollosConStock]);
  const maxKg = telaPorTipo[0]?.kg ?? 0;

  // Últimos ingresos (lotes de tela e insumos juntos).
  const ingresos = useMemo(() => {
    type Ingreso = { key: string; created_at: string; titulo: string; n: number; unidad: [string, string]; proveedor?: string; to: string };
    const m = new Map<string, Ingreso>();
    const sumar = (key: string, base: Omit<Ingreso, 'key' | 'n'>) => {
      const cur = m.get(key);
      if (cur) cur.n += 1;
      else m.set(key, { ...base, key, n: 1 });
    };
    (rollos.data ?? []).forEach((r) =>
      sumar(`t${r.lote_id}`, { created_at: r.lote.created_at, titulo: r.lote.tipo?.nombre ?? 'Tela', unidad: ['rollo', 'rollos'], proveedor: r.lote.proveedor?.nombre_comercial, to: '/inventario' }),
    );
    (insumos.data ?? []).forEach((i) =>
      sumar(`i${i.lote_id}`, { created_at: i.lote.created_at, titulo: i.lote.tipo?.nombre ?? 'Insumo', unidad: ['fila de insumo', 'filas de insumo'], proveedor: i.lote.proveedor?.nombre_comercial, to: '/inventario/insumos' }),
    );
    return [...m.values()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 5)
      .map((g) => ({ ...g, detalle: [plural(g.n, g.unidad[0], g.unidad[1]), g.proveedor].filter(Boolean).join(' · ') }));
  }, [rollos.data, insumos.data]);

  // Proveedores por tipo, de mayor a menor (solo tipos con al menos uno).
  const porTipo = useMemo(() => {
    const m = new Map<number, { nombre: string; n: number }>();
    lista.forEach((p) => {
      const cur = m.get(p.tipo_id) ?? { nombre: p.tipo?.nombre ?? '—', n: 0 };
      cur.n += 1;
      m.set(p.tipo_id, cur);
    });
    return [...m.values()].sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
  }, [lista]);

  const recientes = useMemo(() => [...lista].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5), [lista]);

  // Cada uno ve en el Dashboard solo los datos de sus sectores.
  const { puede, puedeEntrar } = usePermisos();
  const verInv = puede('inventario');
  const verProv = puede('proveedores');
  const editaInv = puede('inventario', 'editar');
  const editaProv = puede('proveedores', 'editar');

  const cargando = proveedores.isLoading;
  const cargandoInv = rollos.isLoading || insumos.isLoading;
  const enPapelera = (editaProv ? papelera.data?.length ?? 0 : 0) + (editaInv ? (rollosPapelera.data?.length ?? 0) + (insumosPapelera.data?.length ?? 0) : 0);

  const kpis: { label: string; value: string | number; sub?: string; to: string; loading: boolean; ver: boolean }[] = [
    { label: 'Rollos con stock', value: rollosConStock.length, sub: `${formatNum(kgDisp, 1)} kg · ${formatNum(mDisp)} m`, to: '/inventario', loading: cargandoInv, ver: verInv },
    { label: 'Insumos con stock', value: insumosConStock.length, sub: insumos.data ? `${plural(insumos.data.length, 'fila', 'filas')} cargadas` : undefined, to: '/inventario/insumos', loading: cargandoInv, ver: verInv },
    { label: 'Proveedores activos', value: lista.length, sub: `${plural(porTipo.length, 'tipo', 'tipos')} en uso`, to: '/proveedores', loading: cargando, ver: verProv },
    { label: 'En papelera', value: enPapelera, to: '/papelera', loading: cargando || cargandoInv, ver: editaInv || editaProv },
  ].filter((k) => k.ver);

  const maxTipo = porTipo[0]?.n ?? 0;
  const sectores = MODULOS.filter((m) => m.path !== '/' && puedeEntrar(m));
  const COLS_LG: Record<number, string> = { 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={<span className="first-letter:uppercase">{hoy}</span>} />

      <AvisoInstalar />

      {/* Indicadores: un solo panel dividido */}
      {kpis.length > 0 && (
      <Panel className={clsx('grid grid-cols-2 gap-px overflow-hidden bg-border', COLS_LG[kpis.length])}>
        {kpis.map((k) => (
          <Link
            key={k.label}
            to={k.to}
            className="group flex flex-col gap-1.5 bg-surface px-4 py-4 transition-colors odd:last:col-span-2 hover:bg-raised md:px-6 md:py-5 lg:odd:last:col-span-1"
          >
            <span className="text-[13px] text-muted first-letter:uppercase">{k.label}</span>
            {k.loading ? <Skeleton className="h-8 w-12" /> : <span className="num font-condensed text-[32px] font-semibold leading-8">{k.value}</span>}
            {k.sub && !k.loading && <span className="num text-xs text-faint">{k.sub}</span>}
          </Link>
        ))}
      </Panel>
      )}

      {verProv && proveedores.isError && (
        <Panel>
          <ErrorBlock message={`No se pudieron cargar los datos. ${errorMessage(proveedores.error)}`} onRetry={() => proveedores.refetch()} />
        </Panel>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Tela disponible por tipo */}
        {verInv && (
        <Panel>
          <header className="flex items-center justify-between px-4 pb-2 pt-4 md:px-6">
            <h2 className="text-base font-medium">Tela disponible por tipo</h2>
            <Link to="/inventario" className="text-[13px] text-muted hover:text-ink">
              Ver inventario
            </Link>
          </header>
          {cargandoInv ? (
            <ListaSkeleton />
          ) : telaPorTipo.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-sm text-muted md:px-6">Cuando ingreses rollos, acá vas a ver cuántos kilos quedan de cada tela.</p>
          ) : (
            <ul className="px-4 pb-4 md:px-6">
              {telaPorTipo.slice(0, 6).map((t, i) => (
                <li key={t.nombre} className="py-2">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className={clsx('truncate', i === 0 ? 'text-ink' : 'text-muted')}>{t.nombre}</span>
                    <span className="num flex-none text-ink">
                      {t.kg > 0 ? `${formatNum(t.kg, 1)} kg` : `${formatNum(t.metros)} m`}
                      {t.kg > 0 && t.metros > 0 && <span className="text-faint"> · {formatNum(t.metros)} m</span>}
                    </span>
                  </div>
                  <div className="mt-1.5 h-[3px] rounded-full bg-raised">
                    <div className={clsx('h-full rounded-full', i === 0 ? 'bg-ink' : 'bg-faint/70')} style={{ width: `${maxKg > 0 ? Math.max(4, (t.kg / maxKg) * 100) : 4}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        )}

        {/* Últimos ingresos */}
        {verInv && (
        <Panel>
          <header className="flex items-center justify-between px-4 pb-2 pt-4 md:px-6">
            <h2 className="text-base font-medium">Últimos ingresos</h2>
            {editaInv && (
              <Link to="/inventario?ingresar=1" className="text-[13px] text-muted hover:text-ink">
                Ingresar rollos
              </Link>
            )}
          </header>
          {cargandoInv ? (
            <ListaSkeleton />
          ) : ingresos.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-sm text-muted md:px-6">Todavía no hay ingresos de telas ni insumos.</p>
          ) : (
            <ul className="pb-2">
              {ingresos.map((g) => (
                <li key={g.key}>
                  <Link to={g.to} className="flex items-center gap-4 px-4 py-2.5 transition-colors hover:bg-raised/60 active:bg-raised md:px-6">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{g.titulo}</span>
                      <span className="num mt-0.5 block truncate text-xs text-faint">{g.detalle}</span>
                    </span>
                    <span className="num flex-none text-xs text-faint">{formatRelative(g.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        )}

        {/* Proveedores por tipo */}
        {verProv && (
        <Panel>
          <header className="flex items-center justify-between px-4 pb-2 pt-4 md:px-6">
            <h2 className="text-base font-medium">Proveedores por tipo</h2>
            <Link to="/proveedores" className="text-[13px] text-muted hover:text-ink">
              Ver todos
            </Link>
          </header>
          {cargando ? (
            <ListaSkeleton />
          ) : porTipo.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-sm text-muted md:px-6">Cuando cargues proveedores, acá vas a ver cuántos tenés de cada tipo.</p>
          ) : (
            <ul className="px-4 pb-4 md:px-6">
              {porTipo.slice(0, 6).map((t, i) => (
                <li key={t.nombre} className="py-2">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className={clsx('truncate', i === 0 ? 'text-ink' : 'text-muted')}>{t.nombre}</span>
                    <span className="num text-ink">{t.n}</span>
                  </div>
                  <div className="mt-1.5 h-[3px] rounded-full bg-raised">
                    <div className={clsx('h-full rounded-full', i === 0 ? 'bg-ink' : 'bg-faint/70')} style={{ width: `${Math.max(4, (t.n / maxTipo) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        )}

        {/* Últimos cargados */}
        {verProv && (
        <Panel>
          <header className="flex items-center justify-between px-4 pb-2 pt-4 md:px-6">
            <h2 className="text-base font-medium">Últimos proveedores cargados</h2>
            {editaProv && (
              <Link to="/proveedores?nuevo=1" className="text-[13px] text-muted hover:text-ink">
                Agregar
              </Link>
            )}
          </header>
          {cargando ? (
            <ListaSkeleton />
          ) : recientes.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-sm text-muted md:px-6">Todavía no hay proveedores. Agregá el primero desde Proveedores.</p>
          ) : (
            <ul className="pb-2">
              {recientes.map((p) => (
                <li key={p.id}>
                  <Link to="/proveedores" className="flex items-center gap-4 px-4 py-2.5 transition-colors hover:bg-raised/60 active:bg-raised md:px-6">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{p.nombre_comercial}</span>
                      <span className="mt-0.5 block truncate text-xs text-faint">
                        <span className="num">{p.codigo}</span> · {p.tipo?.nombre ?? '—'}
                      </span>
                    </span>
                    <span className="num flex-none text-xs text-faint">{formatRelative(p.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        )}
      </div>

      {/* Sectores de la fábrica */}
      {sectores.length > 0 && (
      <Panel>
        <header className="px-4 pb-2 pt-4 md:px-6">
          <h2 className="text-base font-medium">Sectores</h2>
        </header>
        <ul className="grid grid-cols-1 px-2 pb-3 sm:grid-cols-2 md:px-4 xl:grid-cols-3">
          {sectores.map((m) => (
            <li key={m.key}>
              <Link to={m.path} className="group flex items-center gap-3 rounded-control px-2 py-2.5 transition-colors hover:bg-raised active:bg-raised">
                <m.icon className={clsx('h-4 w-4 flex-none', m.listo ? 'text-ink' : 'text-faint')} strokeWidth={1.75} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className={clsx('block truncate text-sm', m.listo ? 'text-ink' : 'text-muted')}>{m.label}</span>
                  <span className="block truncate text-xs text-faint">{m.listo ? m.descripcion : 'En construcción'}</span>
                </span>
                <ChevronRight className="h-4 w-4 flex-none text-faint opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
      )}
    </div>
  );
}

function ListaSkeleton() {
  return (
    <ul className="px-4 pb-4 md:px-6">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="py-2.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-1.5 h-3 w-24" />
        </li>
      ))}
    </ul>
  );
}
