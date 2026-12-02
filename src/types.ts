export interface TipoProveedor {
  id: number;
  nombre: string;
  created_at: string;
}

export interface Proveedor {
  id: number;
  codigo: string;
  nombre_comercial: string;
  tipo_id: number;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  observaciones: string | null;
  deleted_at: string | null;
  created_at: string;
  tipo?: Pick<TipoProveedor, 'id' | 'nombre'> | null;
}

export type ProveedorInput = Pick<
  Proveedor,
  'nombre_comercial' | 'tipo_id' | 'telefono' | 'email' | 'direccion' | 'observaciones'
>;

// ---------------------------------------------------------------------
// Inventario de telas e insumos
// ---------------------------------------------------------------------
export interface TipoTela {
  id: number;
  nombre: string;
  composicion: string | null;
  onzas: number | null;
  created_at: string;
}

export interface TipoInsumo {
  id: number;
  nombre: string;
  composicion: string | null;
  created_at: string;
}

export type TipoInventarioInput = { nombre: string; composicion: string | null; onzas?: number | null };

type ProveedorRef = Pick<Proveedor, 'id' | 'nombre_comercial'>;

export interface LoteTela {
  id: number;
  tipo_tela_id: number;
  proveedor_id: number | null;
  costo_metro: number;
  ancho_cm: number | null;
  /** Dólar blue (venta) del día del ingreso. */
  cotizacion_usd: number | null;
  cotizacion_fuente: string | null;
  /** costo_metro / cotizacion_usd, lo calcula la base. */
  costo_metro_usd: number | null;
  created_at: string;
  tipo: Pick<TipoTela, 'id' | 'nombre' | 'composicion' | 'onzas'> | null;
  proveedor: ProveedorRef | null;
}

export interface RolloTela {
  id: number;
  codigo: string;
  lote_id: number;
  color: string;
  metros: number;
  kg: number;
  metros_disponible: number;
  kg_disponible: number;
  deleted_at: string | null;
  created_at: string;
  lote: LoteTela;
}

export interface LoteInsumo {
  id: number;
  tipo_insumo_id: number;
  proveedor_id: number | null;
  unidad: string;
  costo_unitario: number;
  cotizacion_usd: number | null;
  cotizacion_fuente: string | null;
  costo_unitario_usd: number | null;
  created_at: string;
  tipo: Pick<TipoInsumo, 'id' | 'nombre' | 'composicion'> | null;
  proveedor: ProveedorRef | null;
}

export interface Insumo {
  id: number;
  codigo: string;
  lote_id: number;
  detalle: string | null;
  cantidad: number;
  cantidad_disponible: number;
  deleted_at: string | null;
  created_at: string;
  lote: LoteInsumo;
}

// ---------------------------------------------------------------------
// Equipo
// ---------------------------------------------------------------------
export type NivelPermiso = 'ver' | 'editar';

export interface Rol {
  id: number;
  nombre: string;
  descripcion: string | null;
  es_dueno: boolean;
  created_at: string;
  permisos: { modulo: string; nivel: NivelPermiso }[];
}

export interface Perfil {
  id: string;
  nombre: string;
  email: string | null;
  rol_id: number | null;
  activo: boolean;
  created_at: string;
  rol: Rol | null;
}
