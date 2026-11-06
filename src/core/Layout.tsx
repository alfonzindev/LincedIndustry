import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { NAV_AREAS, filtrarNavPorRol } from './nav';
import { useAuth } from './auth';
import { BRAND_LOGO_URL, BRAND_NAME, BRAND_PRODUCT } from './brand';

interface PageMeta {
  area: string;
  title: string;
}

const ROUTE_META: Record<string, PageMeta> = {
  '/': { area: 'ANALÍTICA', title: 'Dashboard ejecutivo' },
  '/reportes': { area: 'ANALÍTICA', title: 'Reportes empresariales' },
  '/operaciones/clientes': { area: 'OPERACIONES', title: 'Gestión de clientes' },
  '/clientes': { area: 'OPERACIONES', title: 'Gestión de clientes' },
  '/ventas': { area: 'COMERCIAL', title: 'Registro de ventas' },
  '/cotizaciones': { area: 'COMERCIAL', title: 'Cotizaciones' },
  '/facturacion/comprobantes': { area: 'COMERCIAL', title: 'Comprobantes de pago' },
  '/compras': { area: 'COMPRAS', title: 'Registro de compras' },
  '/operaciones/proveedores': { area: 'COMPRAS', title: 'Gestión de proveedores' },
  '/proveedores': { area: 'COMPRAS', title: 'Gestión de proveedores' },
  '/inventario/productos': { area: 'INVENTARIO', title: 'Catálogo de productos' },
  '/inventario/productos/linced': { area: 'INVENTARIO', title: 'Productos Linced' },
  '/inventario/productos/materiales': { area: 'INVENTARIO', title: 'Materiales e insumos' },
  '/inventario/almacenes': { area: 'INVENTARIO', title: 'Almacenes y existencias' },
  '/inventario/kardex': { area: 'INVENTARIO', title: 'Kardex de inventario' },
  '/inventario/movimientos': { area: 'INVENTARIO', title: 'Ajustes y transferencias' },
  '/logistica': { area: 'LOGÍSTICA', title: 'Mapa geográfico y operaciones' },
  '/logistica/mapa': { area: 'LOGÍSTICA', title: 'Mapa geográfico y operaciones' },
  '/logistica/ubicaciones': { area: 'LOGÍSTICA', title: 'Directorio logístico' },
  '/logistica/rutas': { area: 'LOGÍSTICA', title: 'Preparación de rutas' },
  '/logistica/mi-ruta': { area: 'LOGÍSTICA', title: 'Mi ruta de despacho' },
  '/transporte/conductores': { area: 'LOGÍSTICA', title: 'Directorio de conductores' },
  '/transporte/vehiculos': { area: 'LOGÍSTICA', title: 'Flota de vehículos' },
  '/documentos': { area: 'DOCUMENTOS', title: 'Registro documental' },
  '/finanzas/cobrar': { area: 'FINANZAS', title: 'Cuentas por cobrar' },
  '/finanzas/pagar': { area: 'FINANZAS', title: 'Cuentas por pagar' },
  '/finanzas/caja': { area: 'FINANZAS', title: 'Movimientos de caja' },
  '/administracion/auditoria': { area: 'ADMINISTRACIÓN', title: 'Auditoría del sistema' },
  '/configuracion': { area: 'ADMINISTRACIÓN', title: 'Configuración general' },
  '/configuracion/roles': { area: 'ADMINISTRACIÓN', title: 'Roles y permisos' },
};

export default function Layout() {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { user, rol, logout } = useAuth();
  const location = useLocation();

  // Filtrado de navegación según el rol del usuario autenticado (H-05)
  const navAreasFiltradas = useMemo(() => {
    return filtrarNavPorRol(NAV_AREAS, rol);
  }, [rol]);

  // Acordeón de navegación: módulos inicialmente expandidos para visibilidad inmediata en escritorio
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    ventas: true,
    inventario: true,
    logistica: true,
    transporte: true,
    finanzas: true,
    administracion: true,
  });

  // Asegura que la rama correspondiente a la ruta actual permanezca siempre abierta
  useEffect(() => {
    navAreasFiltradas.forEach((area) => {
      area.modules.forEach((mod) => {
        if (mod.subitems?.some((sub) => sub.to === location.pathname)) {
          setExpanded((prev) => ({ ...prev, [mod.id]: true }));
        }
      });
    });
  }, [location.pathname, navAreasFiltradas]);

  const toggleModule = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const meta = ROUTE_META[location.pathname] ?? {
    area: 'ÁREA DE TRABAJO',
    title: BRAND_PRODUCT,
  };

  return (
    <div className="app">
      {/* Telón de fondo oscuro para el cajón móvil */}
      {mobileDrawerOpen && (
        <button
          className="sidebar-scrim"
          aria-label="Cerrar menú de navegación"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      {/* Menú lateral jerárquico */}
      <aside className={`sidebar ${mobileDrawerOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-lockup">
            <div className="brand-mark">
              <img
                src={BRAND_LOGO_URL}
                alt="Logo LincedIndustry"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/lincedindustry-logo.png';
                }}
              />
            </div>
            <div>
              <b>{BRAND_NAME}</b>
              <span>ERP · Industria de Bebidas</span>
            </div>
            {/* Botón de cierre visible únicamente en móvil cuando el cajón está abierto */}
            <button
              type="button"
              className="sidebar-close"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Cerrar menú"
            >
              <X size={18} />
            </button>
          </div>
          <div className="brand-subtitle">PLATAFORMA EMPRESARIAL</div>
        </div>

        {/* Navegación por áreas y módulos (filtrados por rol) */}
        <div className="sidebar-nav-container">
          {navAreasFiltradas.map((area) => (
            <div key={area.area} className="nav-area-section">
              <div className="nav-area-title">{area.area}</div>
              <nav className="nav-modules-list" aria-label={`Área ${area.area}`}>
                {area.modules.map((mod) => {
                  if (mod.subitems && mod.subitems.length > 0) {
                    const isOpen = Boolean(expanded[mod.id]);
                    const hasActiveSub = mod.subitems.some((sub) => sub.to === location.pathname);

                    return (
                      <div key={mod.id} className="nav-accordion-item">
                        <button
                          type="button"
                          className={`nav-module-btn ${isOpen ? 'is-open' : ''} ${hasActiveSub ? 'has-active' : ''}`}
                          onClick={() => toggleModule(mod.id)}
                          aria-expanded={isOpen}
                        >
                          <span className="nav-module-label">
                            <mod.icon size={17} strokeWidth={1.8} />
                            <span>{mod.label}</span>
                          </span>
                          <span className="nav-toggle-badge" aria-hidden="true">
                            {isOpen ? '−' : '+'}
                          </span>
                        </button>

                        {isOpen && (
                          <div className="nav-subgroup" role="region" aria-label={`Submódulos de ${mod.label}`}>
                            {mod.subitems.map((sub) => (
                              <NavLink
                                key={sub.to}
                                to={sub.to}
                                className={({ isActive }) => `nav-sublink ${isActive ? 'active' : ''}`}
                                onClick={() => setMobileDrawerOpen(false)}
                              >
                                <span className="nav-sublink-dot" />
                                <span>{sub.label}</span>
                              </NavLink>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Enlace directo
                  return (
                    <NavLink
                      key={mod.to}
                      to={mod.to!}
                      end={mod.to === '/'}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMobileDrawerOpen(false)}
                    >
                      <span className="nav-module-label">
                        <mod.icon size={17} strokeWidth={1.8} />
                        <span>{mod.label}</span>
                      </span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="side-foot">
          <div className="side-status-dot" />
          <span>Moneda: PEN (S/) · IGV 18%</span>
        </div>
      </aside>

      {/* Contenido principal y barra superior */}
      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Abrir menú de navegación"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-heading">
              <span className="topbar-eyebrow">{meta.area}</span>
              <b>{meta.title}</b>
            </div>
          </div>

          <div className="who">
            <div className="user-identity">
              <div className="avatar">{(user ?? 'A').slice(0, 1).toUpperCase()}</div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2 }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user}</span>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                  Rol:{' '}
                  <b style={{ color: rol === 'administrador' ? '#38bdf8' : '#cbd5e1', textTransform: 'capitalize' }}>
                    {rol ?? 'Sin rol'}
                  </b>
                </span>
              </div>
            </div>
            <button
              className="btn btn-sm btn-logout"
              onClick={() => void logout()}
              title="Cerrar sesión"
            >
              <LogOut size={14} />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <main className="page">
          <Outlet />
        </main>

        <footer className="app-footer">
          <span>{BRAND_PRODUCT} · LincedIndustry Bebidas S.A.C.</span>
          <span>Gestión Integrada · Operaciones y Finanzas PEN</span>
        </footer>
      </div>
    </div>
  );
}
