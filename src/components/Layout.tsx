import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Download, LogOut, Menu, Share, SquarePlus, X } from 'lucide-react';
import { GRUPOS, MODULOS, moduloPorPath } from '../config/modules';
import { useAuth } from '../hooks/useAuth';
import { useInstall } from '../hooks/useInstall';
import { Button, Modal } from './ui';

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Secciones" className="flex flex-col gap-5">
      {GRUPOS.map((g) => (
        <div key={g.key}>
          {g.label && <p className="mb-1.5 px-3 text-xs text-faint">{g.label}</p>}
          <ul className="flex flex-col gap-0.5">
            {MODULOS.filter((m) => m.grupo === g.key).map((m) => (
              <li key={m.key}>
                <NavLink
                  to={m.path}
                  end={m.path === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    clsx(
                      'group flex h-10 items-center gap-2.5 rounded-control px-3 text-sm transition-colors duration-150 lg:h-[34px]',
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
  const { available, ios, install } = useInstall();
  const [iosHelp, setIosHelp] = useState(false);
  const email = session?.user.email ?? '';

  return (
    <div className="flex flex-col gap-3">
      {available && (
        <Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => (ios ? setIosHelp(true) : install())} className="w-full">
          Instalar app
        </Button>
      )}
      <div className="flex items-center gap-2.5 px-1">
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-active text-sm font-semibold uppercase">{email.charAt(0) || '·'}</span>
        <span className="min-w-0 flex-1 truncate text-[13px] text-muted" title={email}>
          {email}
        </span>
        <button
          onClick={signOut}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="flex h-8 w-8 flex-none items-center justify-center rounded-control text-faint transition-colors hover:bg-raised hover:text-ink"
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

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const actual = moduloPorPath(location.pathname);

  useEffect(() => {
    document.title = actual && actual.path !== '/' ? `${actual.label} · Ccalle Fábrica` : 'Ccalle Fábrica';
  }, [actual]);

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
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-ground px-2 pt-[env(safe-area-inset-top)] lg:hidden">
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={menuOpen}
          className="flex h-11 w-11 items-center justify-center rounded-control text-ink active:bg-raised"
        >
          <Menu className="h-5 w-5" />
        </button>
        <img src="/logo.png" alt="Ccalle" width={148} height={63} className="h-[22px] w-auto" />
        <span className="truncate text-sm text-muted">{actual?.label ?? ''}</span>
      </header>

      {/* Menú a pantalla completa (teléfono y tablet) */}
      {menuOpen && (
        <div className="anim-fade fixed inset-0 z-40 flex flex-col bg-ground lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <div className="flex items-start justify-between px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
            <Brand />
            <button onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-control text-ink active:bg-raised">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-4">
            <Nav onNavigate={() => setMenuOpen(false)} />
          </div>
          <div className="border-t border-border px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <AccountBlock />
          </div>
        </div>
      )}

      <main className="min-w-0 px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-9">
        <div className="mx-auto max-w-[1240px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
