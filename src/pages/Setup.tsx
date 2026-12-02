// Se muestra mientras el archivo .env no tenga las claves de Supabase.
const PASOS = [
  {
    titulo: 'Crear el proyecto en Supabase',
    texto: (
      <>
        Entrá a <span className="text-ink">supabase.com</span>, creá un proyecto nuevo y esperá a que termine de prepararse.
      </>
    ),
  },
  {
    titulo: 'Crear las tablas',
    texto: (
      <>
        En <span className="text-ink">SQL Editor → New query</span> pegá el contenido de <code className="text-ink">supabase/01_proveedores.sql</code> y tocá Run.
      </>
    ),
  },
  {
    titulo: 'Completar el archivo .env',
    texto: (
      <>
        En <span className="text-ink">Project Settings → API</span> copiá la <span className="text-ink">Project URL</span> y la clave pública{' '}
        <span className="text-ink">anon</span> en <code className="text-ink">VITE_SUPABASE_URL</code> y <code className="text-ink">VITE_SUPABASE_ANON_KEY</code>.
      </>
    ),
  },
  {
    titulo: 'Crear tu usuario',
    texto: (
      <>
        En <span className="text-ink">Authentication → Users → Add user</span> cargá tu email y contraseña, con “Auto confirm user” activado.
      </>
    ),
  },
  {
    titulo: 'Reiniciar la app',
    texto: (
      <>
        Cortá <code className="text-ink">npm run dev</code> con Ctrl+C y volvé a ejecutarlo.
      </>
    ),
  },
];

export function Setup() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
      <div className="anim-rise w-full max-w-[560px]">
        <img src="/logo.png" alt="Ccalle" width={640} height={270} className="h-auto w-[180px]" />
        <h1 className="font-condensed mt-8 text-[28px] font-semibold leading-8">Falta conectar Supabase</h1>
        <p className="mt-2 text-sm text-muted">El archivo .env todavía no tiene las claves del proyecto.</p>
        <ol className="mt-8 flex flex-col">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="flex gap-4 border-t border-border py-4">
              <span className="num flex h-6 w-6 flex-none items-center justify-center rounded-full bg-active text-xs font-semibold">{i + 1}</span>
              <div>
                <p className="text-sm font-medium">{p.titulo}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
