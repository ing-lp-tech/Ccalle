import { Link } from 'react-router-dom';
import { Lock, LogOut } from 'lucide-react';
import { Button, PageHeader, Panel } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

/** Pantalla completa cuando el usuario no puede usar la app (sin rol, dado de baja o falta configurar). */
export function SinAcceso({ titulo, mensaje, onReintentar }: { titulo: string; mensaje: string; onReintentar?: () => void }) {
  const { session, signOut } = useAuth();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
      <div className="w-full max-w-[420px]">
        <img src="/logo.png" alt="Ccalle" width={148} height={63} className="h-auto w-[120px]" />
        <h1 className="mt-8 font-condensed text-[28px] font-semibold leading-8">{titulo}</h1>
        <p className="mt-2 text-sm text-muted">{mensaje}</p>
        <p className="mt-4 truncate text-xs text-faint">Sesión iniciada como {session?.user.email}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {onReintentar && (
            <Button variant="primary" onClick={onReintentar}>
              Volver a revisar
            </Button>
          )}
          <Button icon={<LogOut className="h-4 w-4" />} onClick={signOut}>
            Cerrar sesión
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Dentro de la app, al entrar a un sector que su rol no permite. */
export function NoPermitido({ sector }: { sector: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={sector} />
      <Panel className="flex flex-col items-start gap-4 px-5 py-8 md:px-6">
        <Lock className="h-5 w-5 text-faint" strokeWidth={1.75} aria-hidden />
        <div>
          <p className="text-base font-medium">No tenés acceso a este sector</p>
          <p className="mt-1 text-sm text-muted">Si lo necesitás para tu trabajo, pedile a un dueño que se lo agregue a tu rol.</p>
        </div>
        <Link to="/" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
          Ir al inicio
        </Link>
      </Panel>
    </div>
  );
}
