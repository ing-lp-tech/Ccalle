import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy, ExternalLink, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button, Panel } from '../../components/ui';
import { proyectoRef, useFuncionEmpleados } from '../../services/equipo';
// El código de la función viaja con la app para poder copiarlo y pegarlo en Supabase.
import codigoFuncion from '../../../supabase/functions/empleados/index.ts?raw';

/** Aviso con los pasos para publicar la función "empleados" (solo aparece si falta o está mal configurada). */
export function ConfigurarFuncion() {
  const estado = useFuncionEmpleados();
  const [copiado, setCopiado] = useState(false);

  if (estado.isLoading || estado.data === 'ok' || estado.data === 'sin_red') return null;
  const soloJwt = estado.data === 'jwt';
  const panel = proyectoRef ? `https://supabase.com/dashboard/project/${proyectoRef}/functions` : 'https://supabase.com/dashboard';

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigoFuncion);
      setCopiado(true);
      toast.success('Código copiado. Pegalo en el editor de Supabase.');
    } catch {
      toast.error('No se pudo copiar. Abrí el archivo supabase/functions/empleados/index.ts y copialo de ahí.');
    }
  };

  return (
    <Panel className="border-warning/40">
      <div className="flex flex-col gap-4 px-4 py-4 md:px-6 md:py-5">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 h-5 w-5 flex-none text-warning" aria-hidden />
          <div className="min-w-0">
            <p className="font-medium">{soloJwt ? 'Falta un ajuste en Supabase para crear empleados' : 'Para crear empleados falta un paso en Supabase'}</p>
            <p className="mt-1 text-sm text-muted">
              {soloJwt
                ? 'La función "empleados" está publicada, pero tiene activada una verificación que no es compatible con tus claves.'
                : 'Crear usuarios necesita la clave secreta de Supabase, que nunca puede estar en la app. Por eso se hace con una función que corre dentro de Supabase. Se publica una sola vez.'}
            </p>
          </div>
        </div>

        <ol className="flex flex-col gap-2.5 text-sm text-muted [counter-reset:paso]">
          {!soloJwt && (
            <>
              <Paso>
                Tocá <span className="text-ink">Copiar código</span> acá abajo.
              </Paso>
              <Paso>
                Abrí <span className="text-ink">Edge Functions</span> en Supabase → <span className="text-ink">Deploy a new function</span> → <span className="text-ink">Via Editor</span>.
              </Paso>
              <Paso>
                Ponele de nombre <span className="num text-ink">empleados</span>, borrá el ejemplo, pegá el código y tocá <span className="text-ink">Deploy function</span>.
              </Paso>
            </>
          )}
          <Paso>
            Entrá a la función <span className="num text-ink">empleados</span> → <span className="text-ink">Details</span>, desactivá <span className="text-ink">Verify JWT</span> y guardá. (La función ya comprueba sola que quien la usa sea dueño.)
          </Paso>
          <Paso>
            Volvé acá y tocá <span className="text-ink">Ya lo hice</span>.
          </Paso>
        </ol>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {!soloJwt && (
            <Button variant="primary" icon={copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={copiar}>
              {copiado ? 'Copiado' : 'Copiar código'}
            </Button>
          )}
          <a
            href={panel}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border border-control bg-surface px-4 text-sm font-medium transition-colors hover:bg-raised active:bg-raised mouse:h-9 mouse:px-3.5"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            Abrir Supabase
          </a>
          <Button icon={<RefreshCw className={estado.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />} onClick={() => estado.refetch()} loading={false}>
            Ya lo hice
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function Paso({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3 [counter-increment:paso] before:flex before:h-6 before:w-6 before:flex-none before:items-center before:justify-center before:rounded-full before:bg-raised before:text-xs before:font-semibold before:text-ink before:content-[counter(paso)]">
      <span className="pt-0.5">{children}</span>
    </li>
  );
}
