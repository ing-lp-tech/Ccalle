import type { ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { Layout } from './components/Layout';
import { MODULOS } from './config/modules';
import { useAuth } from './hooks/useAuth';
import { isSupabaseConfigured } from './lib/supabase';
import { Dashboard } from './pages/Dashboard';
import { Login } from './pages/Login';
import { Papelera } from './pages/Papelera';
import { Proximamente } from './pages/Proximamente';
import { Setup } from './pages/Setup';
import { Proveedores } from './pages/proveedores/Proveedores';
import { Inventario } from './pages/inventario/Inventario';

// Sectores ya construidos. Los demás muestran "en construcción" hasta que se agreguen acá.
const PAGINAS: Record<string, ComponentType> = {
  proveedores: Proveedores,
  inventario: Inventario,
  papelera: Papelera,
};

export default function App() {
  const { session, loading } = useAuth();

  if (!isSupabaseConfigured) return <Setup />;
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ground" aria-label="Cargando">
        <LoaderCircle className="h-5 w-5 animate-spin text-faint" />
      </div>
    );
  }
  if (!session) return <Login />;

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          {MODULOS.filter((m) => m.path !== '/').map((m) => {
            const Pagina = PAGINAS[m.key];
            return <Route key={m.key} path={`${m.path}/*`} element={Pagina ? <Pagina /> : <Proximamente modulo={m} />} />;
          })}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
