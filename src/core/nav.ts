import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  ClipboardList,
  FileText,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LucideIcon,
  Map,
  MapPin,
  Navigation,
  Package,
  Receipt,
  Route,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react';
import type { RolUsuario } from './types';

export interface NavSubItem {
  to: string;
  label: string;
  icon?: LucideIcon;
  roles?: RolUsuario[];
}

export interface NavModule {
  id: string;
  label: string;
  icon: LucideIcon;
  to?: string;
  subitems?: NavSubItem[];
  roles?: RolUsuario[];
}

export interface NavArea {
  area: string;
  modules: NavModule[];
}

/**
 * Estructura jerárquica corporativa que vincula simultáneamente:
 * - Apartado 6. ALCANCE (Áreas de responsabilidad del sistema)
 * - Apartado 8. MÓDULOS FUNCIONALES (Nombres oficiales de los módulos)
 */
export const NAV_AREAS: NavArea[] = [
  {
    area: 'Analítica',
    modules: [
      { id: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
      { id: 'reportes', label: 'Reportes', to: '/reportes', icon: BarChart3 },
    ],
  },
  {
    area: 'Operaciones',
    modules: [
      { id: 'clientes', label: 'Clientes', to: '/operaciones/clientes', icon: Users },
    ],
  },
  {
    area: 'Comercial',
    modules: [
      {
        id: 'ventas',
        label: 'Ventas',
        icon: ShoppingCart,
        subitems: [
          { to: '/ventas', label: 'Registro de ventas', icon: ShoppingCart },
          { to: '/cotizaciones', label: 'Cotizaciones', icon: FileText },
          { to: '/facturacion/comprobantes', label: 'Comprobantes emitidos', icon: Receipt },
        ],
      },
    ],
  },
  {
    area: 'Compras',
    modules: [
      { id: 'compras', label: 'Compras', to: '/compras', icon: Truck },
      { id: 'proveedores', label: 'Proveedores', to: '/operaciones/proveedores', icon: Building2 },
    ],
  },
  {
    area: 'Inventario',
    modules: [
      {
        id: 'inventario',
        label: 'Inventario',
        icon: Package,
        subitems: [
          { to: '/inventario/productos', label: 'Productos', icon: Package },
          { to: '/inventario/almacenes', label: 'Almacenes', icon: Warehouse },
          { to: '/inventario/kardex', label: 'Kardex', icon: ClipboardList },
          { to: '/inventario/movimientos', label: 'Ajustes y transferencias', icon: ArrowLeftRight },
        ],
      },
    ],
  },
  {
    area: 'Logística',
    modules: [
      {
        id: 'logistica',
        label: 'Logística',
        icon: Truck,
        subitems: [
          { to: '/logistica', label: 'Mapa y Operaciones', icon: Map, roles: ['administrador', 'operador_logistico'] },
          { to: '/logistica/ubicaciones', label: 'Directorio de Ubicaciones', icon: MapPin, roles: ['administrador', 'operador_logistico'] },
          { to: '/logistica/rutas', label: 'Preparación de Rutas', icon: Route, roles: ['administrador', 'operador_logistico'] },
          { to: '/logistica/mi-ruta', label: 'Mi Ruta (Conductor)', icon: Navigation, roles: ['conductor', 'administrador', 'operador_logistico'] },
        ],
      },
      {
        id: 'transporte',
        label: 'Transporte',
        icon: Navigation,
        roles: ['administrador', 'operador_logistico'],
        subitems: [
          { to: '/transporte/conductores', label: 'Conductores', icon: Users, roles: ['administrador', 'operador_logistico'] },
          { to: '/transporte/vehiculos', label: 'Vehículos', icon: Truck, roles: ['administrador', 'operador_logistico'] },
        ],
      },
    ],
  },
  {
    area: 'Finanzas',
    modules: [
      {
        id: 'finanzas',
        label: 'Finanzas',
        icon: Landmark,
        subitems: [
          { to: '/finanzas/cobrar', label: 'Cuentas por cobrar', icon: HandCoins },
          { to: '/finanzas/pagar', label: 'Cuentas por pagar', icon: Landmark },
          { to: '/finanzas/caja', label: 'Movimientos de caja', icon: Wallet },
        ],
      },
    ],
  },
  {
    area: 'Documentos',
    modules: [
      { id: 'documentos', label: 'Documentos', to: '/documentos', icon: FileText },
    ],
  },
  {
    area: 'Administración',
    modules: [
      {
        id: 'administracion',
        label: 'Administración',
        icon: Settings,
        roles: ['administrador'],
        subitems: [
          { to: '/administracion/auditoria', label: 'Auditoría', icon: ShieldCheck, roles: ['administrador'] },
          { to: '/configuracion', label: 'Configuración', icon: Settings, roles: ['administrador'] },
          { to: '/configuracion/roles', label: 'Roles y permisos', icon: Users, roles: ['administrador'] },
        ],
      },
    ],
  },
];

import { normalizarRol } from '../modules/administracion/roles.service';

/**
 * Filtra la jerarquía de navegación según el rol del usuario autenticado (H-05 & Fase 2.6).
 * - Administrador: Visualiza todas las áreas del sistema.
 * - Conductor: Visualiza exclusivamente las opciones autorizadas para su perfil (/logistica/mi-ruta).
 * - Operador: Visualiza operaciones, inventario, compras, logística completa, finanzas y reportes.
 * - Ventas: Visualiza comercial (ventas, comprobantes), clientes y reportes.
 * - Compras: Visualiza compras, proveedores, productos e insumos.
 * - Almacén: Visualiza inventario completo (productos, almacenes, kardex, transferencias).
 */
export function filtrarNavPorRol(areas: NavArea[], rol: RolUsuario | null): NavArea[] {
  if (!rol) return [];
  const r = normalizarRol(rol);
  if (r === 'administrador') return areas;

  const esOp = r === 'operador' || r === 'operador_logistico';
  const esVta = r === 'ventas';
  const esCmp = r === 'compras';
  const esAlm = r === 'almacen' || r === 'almacenero';
  const esCond = r === 'conductor';

  return areas
    .map((area) => {
      // Filtrar áreas según rol
      if (esCond && area.area !== 'Logística') return null;
      if ((esVta || esCmp || esAlm || esOp) && area.area === 'Administración') return null;
      if (esVta && !['Analítica', 'Operaciones', 'Comercial', 'Documentos'].includes(area.area)) return null;
      if (esCmp && !['Compras', 'Inventario', 'Operaciones', 'Documentos'].includes(area.area)) return null;
      if (esAlm && !['Inventario', 'Compras', 'Documentos'].includes(area.area)) return null;

      const modulos = area.modules
        .map((mod) => {
          // Si el módulo restringe roles explícitamente y el rol actual no está incluido
          if (mod.roles) {
            const modRolesNorm = mod.roles.map((x) => normalizarRol(x));
            if (!modRolesNorm.includes(r)) {
              return null;
            }
          }

          // Si el módulo posee submódulos
          if (mod.subitems && mod.subitems.length > 0) {
            const subitems = mod.subitems.filter((sub) => {
              if (sub.roles) {
                const subRolesNorm = sub.roles.map((x) => normalizarRol(x));
                return subRolesNorm.includes(r);
              }
              // Submódulos sin roles explícitos
              if (esCond) return false;
              return true;
            });
            if (subitems.length === 0) return null;
            return { ...mod, subitems };
          }

          // Enlaces directos sin submódulos
          if (!mod.roles && esCond) return null;
          return mod;
        })
        .filter((mod): mod is NavModule => mod !== null);

      if (modulos.length === 0) return null;
      return { ...area, modules: modulos };
    })
    .filter((area): area is NavArea => area !== null);
}

