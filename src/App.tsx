import type { ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { Layout } from './components/Layout';
import { MODULOS } from './config/modules';
import { useAuth } from './hooks/useAuth';
import { PermisosProvider, useMiPerfil, usePermisos } from './hooks/usePermisos';
import { errorMessage, isSupabaseConfigured } from './lib/supabase';
import { NoPermitido, SinAcceso } from './pages/Acceso';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Papelera } from './pages/Papelera';
import { Proximamente } from './pages/Proximamente';
import { Setup } from './pages/Setup';
import { Equipo } from './pages/equipo/Equipo';
import { Proveedores } from './pages/proveedores/Proveedores';
import { Inventario } from './pages/inventario/Inventario';

// Sectores ya construidos. Los demás muestran "en construcción" hasta que se agreguen acá.
const PAGINAS: Record<string, ComponentType> = {
  proveedores: Proveedores,
  inventario: Inventario,
  equipo: Equipo,
  papelera: Papelera,
};

const Cargando = () => (
  <div className="flex min-h-dvh items-center justify-center bg-ground" aria-label="Cargando">
    <LoaderCircle className="h-5 w-5 animate-spin text-faint" />
  </div>
);

export default function App() {
  const { session, loading } = useAuth();

  if (!isSupabaseConfigured) return <Setup />;
  if (loading) return <Cargando />;
  if (!session) return <Login />;
  return <ConPerfil />;
}

/** Carga el perfil del usuario (rol y permisos) antes de mostrar la app. */
function ConPerfil() {
  const perfil = useMiPerfil();

  if (perfil.isLoading) return <Cargando />;
  if (perfil.isError) {
    const e = perfil.error as { code?: string };
    const falta = ['42P01', 'PGRST205', 'PGRST200'].includes(e.code ?? '');
    return (
      <SinAcceso
        titulo={falta ? 'Falta configurar el Equipo' : 'No se pudo cargar tu usuario'}
        mensaje={falta ? 'Ejecutá supabase/04_equipo.sql en el SQL Editor de Supabase y volvé a revisar.' : errorMessage(perfil.error)}
        onReintentar={() => perfil.refetch()}
      />
    );
  }
  const p = perfil.data;
  if (!p || !p.rol) {
    return (
      <SinAcceso
        titulo="Todavía no tenés permisos"
        mensaje="Tu usuario existe pero no tiene un rol asignado. Pedile a un dueño que te asigne uno desde Equipo."
        onReintentar={() => perfil.refetch()}
      />
    );
  }
  if (!p.activo) {
    return <SinAcceso titulo="Usuario dado de baja" mensaje="Tu usuario está desactivado. Si es un error, hablá con un dueño." onReintentar={() => perfil.refetch()} />;
  }

  return (
    <PermisosProvider perfil={p}>
      <Rutas />
    </PermisosProvider>
  );
}

function Rutas() {
  const { puedeEntrar } = usePermisos();
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {MODULOS.filter((m) => m.path !== '/').map((m) => {
            const Pagina = PAGINAS[m.key];
            const contenido = !puedeEntrar(m) ? <NoPermitido sector={m.label} /> : Pagina ? <Pagina /> : <Proximamente modulo={m} />;
            return <Route key={m.key} path={`${m.path}/*`} element={contenido} />;
          })}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
