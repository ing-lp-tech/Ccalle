import { useMemo, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronRight, Plus, ShieldCheck, UserPlus } from 'lucide-react';
import { Button, ErrorBlock, PageHeader, Panel, Pill, Skeleton } from '../../components/ui';
import { MODULOS_CON_PERMISO } from '../../config/modules';
import { useAuth } from '../../hooks/useAuth';
import { errorMessage } from '../../lib/supabase';
import { plural } from '../../lib/format';
import { useEmpleados, useRoles } from '../../services/equipo';
import type { Perfil, Rol } from '../../types';
import { ConfigurarFuncion } from './ConfigurarFuncion';
import { EmpleadoForm } from './EmpleadoForm';
import { RolForm } from './RolForm';

export function Equipo() {
  const { pathname } = useLocation();
  const vista = pathname.startsWith('/equipo/roles') ? 'roles' : 'empleados';
  const { session } = useAuth();
  const empleados = useEmpleados();
  const roles = useRoles();

  const [empForm, setEmpForm] = useState<{ empleado: Perfil | null } | null>(null);
  const [rolForm, setRolForm] = useState<{ rol: Rol | null } | null>(null);

  const lista = useMemo(() => empleados.data ?? [], [empleados.data]);
  const porRol = useMemo(() => {
    const m = new Map<number, number>();
    lista.forEach((p) => p.rol_id && m.set(p.rol_id, (m.get(p.rol_id) ?? 0) + 1));
    return m;
  }, [lista]);

  const activos = lista.filter((p) => p.activo && p.rol).length;
  const subtitulo = empleados.isLoading ? 'Cargando…' : `${plural(activos, 'persona activa', 'personas activas')} · ${plural(roles.data?.length ?? 0, 'rol', 'roles')}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Equipo"
        subtitle={subtitulo}
        actions={
          vista === 'empleados' ? (
            <Button variant="primary" icon={<UserPlus className="h-4 w-4" />} onClick={() => setEmpForm({ empleado: null })}>
              Nuevo empleado
            </Button>
          ) : (
            <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setRolForm({ rol: null })}>
              Nuevo rol
            </Button>
          )
        }
      />

      <nav aria-label="Equipo" className="flex rounded-control border border-border bg-surface p-[3px] sm:self-start">
        {[
          { to: '/equipo', l: 'Empleados', n: lista.length },
          { to: '/equipo/roles', l: 'Roles y permisos', n: roles.data?.length },
        ].map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end
            className={({ isActive }) =>
              clsx('inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[5px] px-4 text-sm transition-colors duration-150 sm:flex-none mouse:h-9', isActive ? 'bg-active font-medium text-ink' : 'text-muted hover:text-ink')
            }
          >
            {t.l}
            {t.n !== undefined && <span className="num text-xs text-faint">{t.n}</span>}
          </NavLink>
        ))}
      </nav>

      {vista === 'empleados' && <ConfigurarFuncion />}

      {vista === 'empleados' ? (
        <Panel>
          {empleados.isError ? (
            <ErrorBlock message={`No se pudo cargar el equipo. ${errorMessage(empleados.error)}`} onRetry={() => empleados.refetch()} />
          ) : empleados.isLoading ? (
            <ListaSkeleton />
          ) : (
            <ul>
              {lista.map((p, i) => (
                <li key={p.id} className={clsx(i > 0 && 'border-t border-rule')}>
                  <button onClick={() => setEmpForm({ empleado: p })} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-raised/60 active:bg-raised md:px-6">
                    <span className={clsx('flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-semibold uppercase', p.activo ? 'bg-active text-ink' : 'bg-raised text-faint')}>
                      {p.nombre.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={clsx('block truncate font-medium', !p.activo && 'text-faint')}>
                        {p.nombre}
                        {p.id === session?.user.id && <span className="ml-2 text-xs font-normal text-faint">vos</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] text-faint">{p.email}</span>
                    </span>
                    <span className="flex flex-none items-center gap-2">
                      {!p.activo ? (
                        <Pill className="bg-negative-bg text-negative">Dado de baja</Pill>
                      ) : p.rol ? (
                        <Pill className={p.rol.es_dueno ? 'bg-ink text-ground' : undefined}>{p.rol.nombre}</Pill>
                      ) : (
                        <Pill className="bg-warning-bg text-warning">Sin rol</Pill>
                      )}
                      <ChevronRight className="h-4 w-4 text-faint" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {roles.isError ? (
            <Panel className="md:col-span-2">
              <ErrorBlock message={`No se pudieron cargar los roles. ${errorMessage(roles.error)}`} onRetry={() => roles.refetch()} />
            </Panel>
          ) : roles.isLoading ? (
            [0, 1].map((i) => (
              <Panel key={i} className="p-5">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="mt-2 h-3 w-48" />
              </Panel>
            ))
          ) : (
            roles.data?.map((r) => <RolCard key={r.id} rol={r} empleados={porRol.get(r.id) ?? 0} onClick={() => setRolForm({ rol: r })} />)
          )}
        </div>
      )}

      <EmpleadoForm open={empForm !== null} empleado={empForm?.empleado ?? null} yo={session?.user.id ?? ''} onClose={() => setEmpForm(null)} />
      <RolForm open={rolForm !== null} rol={rolForm?.rol ?? null} empleados={rolForm?.rol ? porRol.get(rolForm.rol.id) ?? 0 : 0} onClose={() => setRolForm(null)} />
    </div>
  );
}

function RolCard({ rol, empleados, onClick }: { rol: Rol; empleados: number; onClick: () => void }) {
  const label = (key: string) => MODULOS_CON_PERMISO.find((m) => m.key === key)?.label ?? key;
  const editar = rol.permisos.filter((p) => p.nivel === 'editar').map((p) => label(p.modulo));
  const ver = rol.permisos.filter((p) => p.nivel === 'ver').map((p) => label(p.modulo));

  return (
    <button onClick={onClick} className="group flex flex-col gap-3 rounded-card border border-border bg-surface p-5 text-left transition-colors hover:border-control hover:bg-raised/40 active:bg-raised">
      <span className="flex w-full items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-base font-medium">
            {rol.es_dueno && <ShieldCheck className="h-4 w-4 flex-none" aria-hidden />}
            {rol.nombre}
          </span>
          {rol.descripcion && <span className="mt-1 block text-sm text-muted">{rol.descripcion}</span>}
        </span>
        <span className="num flex-none text-xs text-faint">{plural(empleados, 'persona', 'personas')}</span>
      </span>
      {rol.es_dueno ? (
        <span className="text-[13px] text-muted">Acceso total y administra el Equipo.</span>
      ) : editar.length + ver.length === 0 ? (
        <span className="text-[13px] text-warning">Sin acceso a ningún sector todavía.</span>
      ) : (
        <span className="flex flex-col gap-1 text-[13px]">
          {editar.length > 0 && (
            <span className="text-muted">
              <span className="text-ink">Edita</span> {editar.join(', ')}
            </span>
          )}
          {ver.length > 0 && (
            <span className="text-muted">
              <span className="text-ink">Ve</span> {ver.join(', ')}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

function ListaSkeleton() {
  return (
    <ul>
      {[0, 1, 2].map((i) => (
        <li key={i} className={clsx('flex items-center gap-3 px-4 py-3 md:px-6', i > 0 && 'border-t border-rule')}>
          <Skeleton className="h-9 w-9 rounded-full" />
          <span className="flex-1">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-1.5 h-3 w-52" />
          </span>
        </li>
      ))}
    </ul>
  );
}
