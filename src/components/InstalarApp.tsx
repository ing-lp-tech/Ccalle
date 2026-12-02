import { useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Download, EllipsisVertical, MonitorDown, Share, SquarePlus, X } from 'lucide-react';
import { useInstall, type Plataforma } from '../hooks/useInstall';
import { Button, IconButton, Modal } from './ui';

// ---------------------------------------------------------------------
// Pasos para instalar, según el dispositivo y el navegador.
// ---------------------------------------------------------------------
const PASOS: Record<Plataforma, { titulo: string; pasos: ReactNode[] }> = {
  android: {
    titulo: 'Android (Chrome)',
    pasos: [
      <>Tocá el menú <Ico><EllipsisVertical /></Ico> arriba a la derecha de Chrome.</>,
      <>Elegí <b>Instalar app</b> (o <b>Agregar a la pantalla principal</b>).</>,
      <>Confirmá con <b>Instalar</b>. El ícono aparece junto a tus otras apps.</>,
    ],
  },
  'ios-safari': {
    titulo: 'iPhone o iPad (Safari)',
    pasos: [
      <>Tocá <b>Compartir</b> <Ico><Share /></Ico> en la barra de Safari.</>,
      <>Bajá y elegí <b>Agregar a inicio</b> <Ico><SquarePlus /></Ico>.</>,
      <>Tocá <b>Agregar</b>. El ícono aparece en tu pantalla de inicio.</>,
    ],
  },
  'ios-otro': {
    titulo: 'iPhone o iPad',
    pasos: [
      <>Tocá <b>Compartir</b> <Ico><Share /></Ico> en la barra de direcciones.</>,
      <>Elegí <b>Agregar a pantalla de inicio</b>.</>,
      <>Si no aparece esa opción, abrí esta misma dirección en <b>Safari</b> y hacelo desde ahí.</>,
    ],
  },
  chrome: {
    titulo: 'PC con Chrome',
    pasos: [
      <>A la derecha de la barra de direcciones, hacé clic en el ícono de instalar <Ico><MonitorDown /></Ico>.</>,
      <>Si no está: menú <Ico><EllipsisVertical /></Ico> → <b>Transmitir, guardar y compartir</b> → <b>Instalar página como app</b>.</>,
      <>Queda en el escritorio y en el menú Inicio, y se abre en su propia ventana.</>,
    ],
  },
  edge: {
    titulo: 'PC con Edge',
    pasos: [
      <>Menú <b>···</b> arriba a la derecha → <b>Aplicaciones</b>.</>,
      <>Elegí <b>Instalar este sitio como una aplicación</b> y confirmá.</>,
      <>Queda en el escritorio y en el menú Inicio, y se abre en su propia ventana.</>,
    ],
  },
  'safari-mac': {
    titulo: 'Mac con Safari',
    pasos: [<>Menú <b>Archivo</b> → <b>Agregar al Dock</b>.</>, <>Queda en el Dock y se abre en su propia ventana.</>],
  },
  firefox: {
    titulo: 'Firefox',
    pasos: [<>Firefox no permite instalar apps web.</>, <>Abrí esta misma dirección en <b>Chrome</b> o <b>Edge</b> e instalala desde ahí.</>],
  },
  otro: {
    titulo: 'Este navegador',
    pasos: [<>Buscá en el menú del navegador la opción <b>Instalar</b> o <b>Agregar a pantalla de inicio</b>.</>, <>Si no la tiene, usá Chrome, Edge o Safari.</>],
  },
};

function Ico({ children }: { children: ReactNode }) {
  return <span className="mx-0.5 inline-flex h-5 w-5 translate-y-[3px] items-center justify-center text-ink [&>svg]:h-4 [&>svg]:w-4">{children}</span>;
}

function AyudaInstalar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { plataforma } = useInstall();
  const [otros, setOtros] = useState(false);
  const actual = PASOS[plataforma];
  const resto = (Object.keys(PASOS) as Plataforma[]).filter((p) => p !== plataforma && p !== 'otro' && p !== 'ios-otro');

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="sm"
      title="Instalar Ccalle Fábrica"
      description="Queda como una app: con su ícono, en su propia ventana y sin escribir la dirección."
      footer={
        <Button variant="primary" onClick={onClose}>
          Entendido
        </Button>
      }
    >
      {import.meta.env.DEV && (
        <p className="mb-4 rounded-control border border-warning/40 bg-warning-bg px-3 py-2.5 text-[13px] text-warning">
          Estás en modo desarrollo (localhost): acá el navegador no permite instalar. Va a funcionar en la dirección publicada (Vercel).
        </p>
      )}
      <ListaPasos titulo={actual.titulo} pasos={actual.pasos} />

      <button onClick={() => setOtros((v) => !v)} className="mt-5 min-h-10 text-[13px] font-medium text-muted underline-offset-4 hover:text-ink hover:underline mouse:min-h-0" aria-expanded={otros}>
        {otros ? 'Ocultar otros dispositivos' : 'Ver cómo se hace en otros dispositivos'}
      </button>
      {otros && (
        <div className="mt-3 flex flex-col gap-5 border-t border-rule pt-4">
          {resto.map((p) => (
            <ListaPasos key={p} titulo={PASOS[p].titulo} pasos={PASOS[p].pasos} />
          ))}
        </div>
      )}
    </Modal>
  );
}

function ListaPasos({ titulo, pasos }: { titulo: string; pasos: ReactNode[] }) {
  return (
    <div>
      <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{titulo}</p>
      <ol className="flex flex-col gap-2.5 text-sm text-muted [&_b]:font-medium [&_b]:text-ink">
        {pasos.map((p, i) => (
          <li key={i} className="flex gap-3">
            <span className="num flex h-6 w-6 flex-none items-center justify-center rounded-full bg-raised text-xs font-semibold text-ink">{i + 1}</span>
            <span className="pt-0.5">{p}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Abre el diálogo del navegador si existe; si no, los pasos. */
function useAccionInstalar() {
  const { install } = useInstall();
  const [ayuda, setAyuda] = useState(false);
  const instalar = async () => {
    const hubo = await install();
    if (!hubo) setAyuda(true);
  };
  return { instalar, ayuda: <AyudaInstalar open={ayuda} onClose={() => setAyuda(false)} /> };
}

// ---------------------------------------------------------------------
// Botón del menú (abajo a la izquierda en la PC, dentro de "Más" en el celular)
// ---------------------------------------------------------------------
export function BotonInstalar({ className }: { className?: string }) {
  const { instalada } = useInstall();
  const { instalar, ayuda } = useAccionInstalar();
  if (instalada) return null;
  return (
    <>
      <Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={instalar} className={clsx('w-full', className)}>
        Instalar app
      </Button>
      {ayuda}
    </>
  );
}

// ---------------------------------------------------------------------
// Aviso en el Dashboard (se puede cerrar; no vuelve en este dispositivo)
// ---------------------------------------------------------------------
const CLAVE = 'ccalle-aviso-instalar-cerrado';

export function AvisoInstalar() {
  const { instalada } = useInstall();
  const { instalar, ayuda } = useAccionInstalar();
  const [cerrado, setCerrado] = useState(() => {
    try {
      return localStorage.getItem(CLAVE) === '1';
    } catch {
      return false;
    }
  });

  if (instalada || cerrado) return ayuda;

  const cerrar = () => {
    setCerrado(true);
    try {
      localStorage.setItem(CLAVE, '1');
    } catch {
      // sin almacenamiento: se vuelve a mostrar la próxima vez, no pasa nada
    }
  };

  return (
    <>
      <section className="flex items-center gap-3 rounded-card border border-border bg-surface py-3 pl-4 pr-2 md:pl-6">
        <img src="/icons/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 flex-none rounded-[10px]" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Instalá la app en este dispositivo</p>
          <p className="mt-0.5 text-[13px] text-muted">Se abre con su ícono, como cualquier app, sin entrar al navegador.</p>
        </div>
        <Button variant="primary" size="sm" icon={<Download className="h-4 w-4" />} onClick={instalar} className="flex-none">
          Instalar
        </Button>
        <IconButton label="No mostrar más" onClick={cerrar}>
          <X className="h-4 w-4" />
        </IconButton>
      </section>
      {ayuda}
    </>
  );
}
