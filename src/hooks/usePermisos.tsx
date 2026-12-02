import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Modulo } from '../config/modules';
import type { NivelPermiso, Perfil } from '../types';
import { useAuth } from './useAuth';

const SELECT_PERFIL = 'id, nombre, email, rol_id, activo, created_at, rol:roles(id, nombre, descripcion, es_dueno, created_at, permisos:rol_permisos(modulo, nivel))';

interface Permisos {
  perfil: Perfil | null;
  esDueno: boolean;
  /** ¿Puede ver (o editar) este sector? */
  puede: (modulo: string, nivel?: NivelPermiso) => boolean;
  /** ¿Aparece este sector en el menú? */
  puedeEntrar: (m: Modulo) => boolean;
}

const PermisosContext = createContext<Permisos | null>(null);

export function useMiPerfil() {
  const { session } = useAuth();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['mi_perfil', uid],
    enabled: Boolean(uid),
    staleTime: 60_000,
    queryFn: async (): Promise<Perfil | null> => {
      const { data, error } = await supabase.from('perfiles').select(SELECT_PERFIL).eq('id', uid!).maybeSingle();
      if (error) throw error;
      return data as unknown as Perfil | null;
    },
  });
}

export function armarPermisos(perfil: Perfil | null): Permisos {
  const activo = Boolean(perfil?.activo && perfil.rol);
  const esDueno = activo && Boolean(perfil?.rol?.es_dueno);
  const niveles = new Map((perfil?.rol?.permisos ?? []).map((p) => [p.modulo, p.nivel]));
  const puede = (modulo: string, nivel: NivelPermiso = 'ver') => {
    if (!activo) return false;
    if (esDueno) return true;
    const n = niveles.get(modulo);
    return n === 'editar' || (n === 'ver' && nivel === 'ver');
  };
  const puedeEntrar = (m: Modulo) => {
    if (m.key === 'dashboard') return activo;
    if (m.key === 'equipo') return esDueno;
    // La Papelera muestra lo borrado de los sectores que el usuario puede editar.
    if (m.key === 'papelera') return puede('proveedores', 'editar') || puede('inventario', 'editar');
    return puede(m.key);
  };
  return { perfil, esDueno, puede, puedeEntrar };
}

export function PermisosProvider({ perfil, children }: { perfil: Perfil | null; children: ReactNode }) {
  return <PermisosContext.Provider value={armarPermisos(perfil)}>{children}</PermisosContext.Provider>;
}

export function usePermisos() {
  const ctx = useContext(PermisosContext);
  if (!ctx) throw new Error('usePermisos fuera de PermisosProvider');
  return ctx;
}
