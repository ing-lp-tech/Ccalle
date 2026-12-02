// Se muestra mientras la app no tenga las claves de Supabase.

// En la PC (npm run dev): las claves van en el archivo .env.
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

// En la versión publicada (Vercel): el .env no se sube, las claves se cargan en Vercel.
const PASOS_PUBLICADA = [
  {
    titulo: 'Abrir las variables del proyecto en Vercel',
    texto: (
      <>
        En <span className="text-ink">vercel.com</span> entrá al proyecto → <span className="text-ink">Settings → Environment Variables</span>.
      </>
    ),
  },
  {
    titulo: 'Agregar las dos claves',
    texto: (
      <>
        <code className="text-ink">VITE_SUPABASE_URL</code> y <code className="text-ink">VITE_SUPABASE_ANON_KEY</code>, con los mismos valores del archivo{' '}
        <code className="text-ink">.env</code> de tu PC. Dejá marcados Production, Preview y Development.
      </>
    ),
  },
  {
    titulo: 'Volver a publicar',
    texto: (
      <>
        En <span className="text-ink">Deployments</span>, en la última publicación tocá <span className="text-ink">···</span> →{' '}
        <span className="text-ink">Redeploy</span>. Las claves se incluyen al construir la app, por eso hace falta publicar de nuevo.
      </>
    ),
  },
  {
    titulo: 'Avisarle a Supabase la dirección nueva',
    texto: (
      <>
        En Supabase → <span className="text-ink">Authentication → URL Configuration</span>, poné esta dirección (
        <code className="text-ink">{typeof location !== 'undefined' ? location.origin : ''}</code>) en <span className="text-ink">Site URL</span>.
      </>
    ),
  },
];

export function Setup() {
  const publicada = import.meta.env.PROD && !['localhost', '127.0.0.1'].includes(location.hostname);
  const pasos = publicada ? PASOS_PUBLICADA : PASOS;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
      <div className="anim-rise w-full max-w-[560px]">
        <img src="/logo.png" alt="Ccalle" width={640} height={270} className="h-auto w-[180px]" />
        <h1 className="font-condensed mt-8 text-[28px] font-semibold leading-8">Falta conectar Supabase</h1>
        <p className="mt-2 text-sm text-muted">
          {publicada ? 'Esta versión publicada todavía no tiene las claves de Supabase. Se cargan una sola vez en Vercel.' : 'El archivo .env todavía no tiene las claves del proyecto.'}
        </p>
        <ol className="mt-8 flex flex-col">
          {pasos.map((p, i) => (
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
