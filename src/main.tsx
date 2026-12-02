import { StrictMode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { AuthProvider } from './hooks/useAuth';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
  },
});

// App instalable: se actualiza sola cuando se publica una versión nueva.
registerSW({ immediate: true });

// Debajo de 1024px está la barra de pestañas inferior: los avisos van arriba de ella.
const mqBarra = window.matchMedia('(max-width: 1023px)');
const useConBarra = () =>
  useSyncExternalStore(
    (cb) => {
      mqBarra.addEventListener('change', cb);
      return () => mqBarra.removeEventListener('change', cb);
    },
    () => mqBarra.matches,
  );

function Avisos() {
  const conBarra = useConBarra();
  return (
    <Toaster
      theme="dark"
      position="bottom-right"
      // Teléfono y tablet: arriba de la barra de pestañas y del gesto de inicio del iPhone.
      offset={conBarra ? { bottom: 'calc(5.25rem + env(safe-area-inset-bottom))', right: 24 } : 24}
      mobileOffset={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))', left: 12, right: 12 }}
      toastOptions={{
        style: { background: '#1a1a1a', border: '1px solid #2e2e2e', color: '#f5f5f5', fontFamily: 'inherit' },
      }}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
      <Avisos />
    </QueryClientProvider>
  </StrictMode>,
);
