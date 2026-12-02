import {
  Boxes,
  Calculator,
  Factory,
  Layers,
  LayoutDashboard,
  Settings,
  Shirt,
  ShoppingCart,
  Ticket,
  Trash2,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface Modulo {
  key: string;
  path: string;
  label: string;
  /** Una línea que dice qué se va a manejar en el sector (se muestra mientras no está construido). */
  descripcion: string;
  icon: LucideIcon;
  listo: boolean;
  grupo: 'general' | 'fabrica' | 'comercial' | 'admin';
}

// Orden del menú. Al terminar un sector, cambiar "listo" a true y agregar su ruta en App.tsx.
export const MODULOS: Modulo[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', descripcion: 'Resumen general de la fábrica.', icon: LayoutDashboard, listo: true, grupo: 'general' },

  { key: 'productos', path: '/productos', label: 'Productos', descripcion: 'Catálogo de prendas, talles, colores y fichas técnicas.', icon: Shirt, listo: false, grupo: 'fabrica' },
  { key: 'produccion', path: '/produccion', label: 'Producción', descripcion: 'Lotes de corte, talleres asignados y avance de cada orden.', icon: Factory, listo: false, grupo: 'fabrica' },
  { key: 'inventario', path: '/inventario', label: 'Inventario Tel/Ins', descripcion: 'Rollos de tela, avíos e insumos con su stock disponible.', icon: Layers, listo: true, grupo: 'fabrica' },
  { key: 'stock', path: '/stock', label: 'Stock Productos', descripcion: 'Prendas terminadas por talle y color, listas para vender.', icon: Boxes, listo: false, grupo: 'fabrica' },
  { key: 'costos', path: '/costos', label: 'Costos', descripcion: 'Costo de cada prenda: tela, avíos, taller y margen.', icon: Calculator, listo: false, grupo: 'fabrica' },

  { key: 'ventas', path: '/ventas', label: 'Ventas', descripcion: 'Pedidos de clientes, entregas y cobros.', icon: ShoppingCart, listo: false, grupo: 'comercial' },
  { key: 'proveedores', path: '/proveedores', label: 'Proveedores', descripcion: 'Telas, avíos, talleres y servicios externos.', icon: Truck, listo: true, grupo: 'comercial' },
  { key: 'finanzas', path: '/finanzas', label: 'Finanzas', descripcion: 'Compras, pagos a proveedores, gastos y caja.', icon: Wallet, listo: false, grupo: 'comercial' },
  { key: 'cupones', path: '/cupones', label: 'Cupones', descripcion: 'Descuentos y promociones para clientes.', icon: Ticket, listo: false, grupo: 'comercial' },

  { key: 'equipo', path: '/equipo', label: 'Equipo', descripcion: 'Usuarios de la app y qué puede ver cada uno.', icon: Users, listo: true, grupo: 'admin' },
  { key: 'configuracion', path: '/configuracion', label: 'Configuración', descripcion: 'Datos de la empresa y preferencias.', icon: Settings, listo: false, grupo: 'admin' },
  { key: 'papelera', path: '/papelera', label: 'Papelera', descripcion: 'Registros eliminados: restaurar o borrar definitivamente.', icon: Trash2, listo: true, grupo: 'admin' },
];

export const GRUPOS: { key: Modulo['grupo']; label: string | null }[] = [
  { key: 'general', label: null },
  { key: 'fabrica', label: 'Fábrica' },
  { key: 'comercial', label: 'Comercial' },
  { key: 'admin', label: 'Administración' },
];

export const moduloPorPath = (path: string) =>
  MODULOS.find((m) => m.path === path) ?? MODULOS.find((m) => m.path !== '/' && path.startsWith(`${m.path}/`));

/** Sectores a los que se les da permiso por rol (Dashboard es de todos; Papelera y Equipo se manejan aparte). */
export const MODULOS_CON_PERMISO = MODULOS.filter((m) => !['dashboard', 'papelera', 'equipo'].includes(m.key));
