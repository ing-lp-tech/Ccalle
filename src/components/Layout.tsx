import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Download, LayoutGrid, LogOut, Share, SquarePlus, X } from 'lucide-react';
import { GRUPOS, MODULOS, moduloPorPath } from '../config/modules';
import { useAuth } from '../hooks/useAuth';
import { useInstall } from '../hooks/useInstall';
import { usePermisos } from '../hooks/usePermisos';
import { Button, Modal } from './ui';

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { puedeEntrar } = usePermisos();
  // Cada usuario ve solo los sectores que su rol permite.
  const visibles = MODULOS.filter(puedeEntrar);
  return (
    <nav aria-label="Secciones" className="flex flex-col gap-5">
      {GRUPOS.filter((g) => visibles.some((m) => m.grupo === g.key)).map((g) => (
        <div key={g.key}>
          {g.label && <p className="mb-1.5 px-3 text-xs text-faint">{g.label}</p>}
          <ul className="flex flex-col gap-0.5">
            {visibles.filter((m) => m.grupo === g.key).map((m) => (
              <li key={m.key}>
                <NavLink
                  to={m.path}
                  end={m.path === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    clsx(
                      'group flex h-11 items-center gap-2.5 rounded-control px-3 text-sm transition-colors duration-150 active:bg-raised mouse:h-[34px]',
                      isActive ? 'bg-active text-ink' : m.listo ? 'text-muted hover:bg-raised hover:text-ink' : 'text-faint hover:bg-raised hover:text-muted',
                    )
                  }
                >
                  <m.icon className="h-4 w-4 flex-none" strokeWidth={1.75} aria-hidden />
                  <span className="truncate">{m.label}</span>
                  {!m.listo && <span className="ml-auto text-[11px] text-faint/80">pronto</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <NavLink to="/" className="block rounded-control focus-visible:outline-offset-4" aria-label="Ccalle Fábrica, ir al inicio">
      <img src="/logo.png" alt="Ccalle" width={148} height={63} className="h-auto w-[132px]" />
      <span className="mt-2 block text-xs text-faint">Administración de fábrica</span>
    </NavLink>
  );
}

function AccountBlock() {
  const { session, signOut } = useAuth();
  const { perfil } = usePermisos();
  const { available, ios, install } = useInstall();
  const [iosHelp, setIosHelp] = useState(false);
  const email = session?.user.email ?? '';
  const nombre = perfil?.nombre || email;

  return (
    <div className="flex flex-col gap-3">
      {available && (
        <Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => (ios ? setIosHelp(true) : install())} className="w-full">
          Instalar app
        </Button>
      )}
      <div className="flex items-center gap-2.5 px-1">
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-active text-sm font-semibold uppercase">{nombre.charAt(0) || '·'}</span>
        <span className="min-w-0 flex-1" title={email}>
          <span className="block truncate text-[13px] text-ink">{nombre}</span>
          <span className="block truncate text-xs text-faint">{perfil?.rol?.nombre ?? email}</span>
        </span>
        <button
          onClick={signOut}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="flex h-10 w-10 flex-none items-center justify-center rounded-control text-faint transition-colors hover:bg-raised hover:text-ink active:bg-raised mouse:h-8 mouse:w-8"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <Modal open={iosHelp} onClose={() => setIosHelp(false)} title="Instalar en iPhone o iPad" width="sm">
        <ol className="flex flex-col gap-3 text-sm text-muted">
          <li className="flex items-center gap-3">
            <Share className="h-5 w-5 flex-none text-ink" aria-hidden />
            <span>
              En Safari, tocá <strong className="font-medium text-ink">Compartir</strong> en la barra de abajo.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <SquarePlus className="h-5 w-5 flex-none text-ink" aria-hidden />
            <span>
              Elegí <strong className="font-medium text-ink">Agregar a inicio</strong> y confirmá.
            </span>
          </li>
        </ol>
      </Modal>
    </div>
  );
}

/**
 * Barra de pestañas abajo (teléfono y tablet): Inicio, hasta 3 sectores del rol y "Más".
 * Queda al alcance del pulgar, como en una app nativa.
 */
function BarraInferior({ onMas, masActivo }: { onMas: () => void; masActivo: boolean }) {
  const { puedeEntrar } = usePermisos();
  const location = useLocation();
  const inicio = MODULOS.find((m) => m.key === 'dashboard')!;
  const sectores = MODULOS.filter((m) => m.listo && puedeEntrar(m) && !['dashboard', 'papelera'].includes(m.key)).slice(0, 3);
  const tabs = [inicio, ...sectores];
  const enTab = tabs.some((m) => (m.path === '/' ? location.pathname === '/' : location.pathname.startsWith(m.path)));

  const clase = (activo: boolean) =>
    clsx(
      'relative flex h-full flex-1 flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-150 active:bg-raised',
      activo ? 'text-ink' : 'text-faint',
    );
  const Marca = () => <span className="absolute inset-x-[30%] top-0 h-0.5 rounded-b-full bg-ink" aria-hidden />;

  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-ground/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-xl">
        {tabs.map((m) => (
          <li key={m.key} className="flex flex-1">
            <NavLink to={m.path} end={m.path === '/'} className={({ isActive }) => clase(isActive)}>
              {({ isActive }) => (
                <>
                  {isActive && <Marca />}
                  <m.icon className="h-5 w-5" strokeWidth={isActive ? 2 : 1.75} aria-hidden />
                  <span className="max-w-full truncate px-1">{m.key === 'dashboard' ? 'Inicio' : m.label.replace(' Tel/Ins', '')}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button onClick={onMas} className={clase(masActivo || !enTab)} aria-label="Más sectores y cuenta">
            {(masActivo || !enTab) && <Marca />}
            <LayoutGrid className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            <span>Más</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const actual = moduloPorPath(location.pathname);

  useEffect(() => {
    document.title = actual && actual.path !== '/' ? `${actual.label} · Ccalle Fábrica` : 'Ccalle Fábrica';
  }, [actual]);

  // Al cambiar de sector, arrancar desde arriba (si no, en el teléfono queda a mitad de página).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <div className="min-h-dvh bg-ground lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Menú lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border lg:flex">
        <div className="px-5 pb-6 pt-6">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-2.5 pb-4">
          <Nav />
        </div>
        <div className="border-t border-border px-3 py-4">
          <AccountBlock />
        </div>
      </aside>

      {/* Barra superior (teléfono y tablet) */}
      {/* La altura suma el notch: el contenido de la barra siempre tiene sus 56px. */}
      <header className="sticky top-0 z-30 border-b border-border bg-ground/95 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
        <div className="flex h-14 items-center gap-3">
          <NavLink to="/" aria-label="Ir al inicio" className="flex-none">
            <img src="/logo.png" alt="Ccalle" width={148} height={63} className="h-[22px] w-auto" />
          </NavLink>
          <span className="h-4 w-px flex-none bg-border" aria-hidden />
          <span className="min-w-0 truncate text-sm text-muted">{actual?.path === '/' ? 'Inicio' : actual?.label ?? ''}</span>
        </div>
      </header>

      {/* Menú a pantalla completa (teléfono y tablet) */}
      {menuOpen && (
        <div className="anim-fade fixed inset-0 z-40 flex flex-col bg-ground pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="flex items-start justify-between px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
            <Brand />
            <button onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-control text-ink active:bg-raised" autoFocus>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="scroll-contain flex-1 overflow-y-auto px-3 pb-4">
            <Nav onNavigate={() => setMenuOpen(false)} />
          </div>
          <div className="border-t border-border px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <AccountBlock />
          </div>
        </div>
      )}

      {/* Margen abajo para la barra de pestañas (+ zona del gesto de inicio del iPhone). */}
      <main className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-5 sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pt-6 lg:px-10 lg:pb-16 lg:pt-9">
        <div className="mx-auto max-w-[1240px]">
          <Outlet />
        </div>
      </main>

      <BarraInferior onMas={() => setMenuOpen(true)} masActivo={menuOpen} />
    </div>
  );
}
