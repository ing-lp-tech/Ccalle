import { Link } from 'react-router-dom';
import type { Modulo } from '../config/modules';
import { PageHeader, Panel } from '../components/ui';

export function Proximamente({ modulo }: { modulo: Modulo }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={modulo.label} subtitle={modulo.descripcion} />
      <Panel className="flex flex-col items-start gap-4 px-5 py-8 md:px-6">
        <modulo.icon className="h-5 w-5 text-faint" strokeWidth={1.75} aria-hidden />
        <div>
          <p className="text-base font-medium">Este sector todavía se está construyendo</p>
          <p className="mt-1 text-sm text-muted">Cuando esté listo va a aparecer acá, con los permisos que ya tenga tu rol.</p>
        </div>
        <Link to="/" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
          Ir al inicio
        </Link>
      </Panel>
    </div>
  );
}
