import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './core/auth';
import Layout from './core/Layout';
import LoginPage from './modules/auth/LoginPage';
import DashboardPage from './modules/dashboard/DashboardPage';
import ClientesPage from './modules/clientes/ClientesPage';
import ProveedoresPage from './modules/proveedores/ProveedoresPage';
import VentasPage from './modules/ventas/VentasPage';
import CotizacionesPage from './modules/ventas/CotizacionesPage';
import ComprasPage from './modules/compras/ComprasPage';
import ProductosPage from './modules/inventario/ProductosPage';
import AlmacenesPage from './modules/inventario/AlmacenesPage';
import KardexPage from './modules/inventario/KardexPage';
import MovimientosPage from './modules/inventario/MovimientosPage';
import ComprobantesPage from './modules/facturacion/ComprobantesPage';
import CuentasPage from './modules/finanzas/CuentasPage';
import CajaPage from './modules/finanzas/CajaPage';
import ReportesPage from './modules/reportes/ReportesPage';
import AuditoriaPage from './modules/administracion/AuditoriaPage';
import ConfiguracionPage from './modules/configuracion/ConfiguracionPage';
import RolesPermisosPage from './modules/administracion/RolesPermisosPage';
import DocumentosPage from './modules/documentos/DocumentosPage';
import LogisticaPage from './modules/logistica/LogisticaPage';
import ConductorRutaPage from './modules/logistica/ConductorRutaPage';
import ConductoresPage from './modules/transporte/ConductoresPage';
import VehiculosPage from './modules/transporte/VehiculosPage';
import { AdminOnly, StaffLogisticoOnly } from './core/RolGuard';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="empty">Cargando…</div>;
  if (!user) return <LoginPage />;
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Analítica */}
        <Route index element={<DashboardPage />} />
        <Route path="reportes" element={<ReportesPage />} />

        {/* Comercial */}
        <Route path="operaciones/clientes" element={<ClientesPage />} />
        <Route path="clientes" element={<Navigate to="/operaciones/clientes" replace />} />
        <Route path="ventas" element={<VentasPage />} />
        <Route path="cotizaciones" element={<CotizacionesPage />} />
        <Route path="facturacion/comprobantes" element={<ComprobantesPage />} />

        {/* Compras */}
        <Route path="compras" element={<ComprasPage />} />
        <Route path="operaciones/proveedores" element={<ProveedoresPage />} />
        <Route path="proveedores" element={<Navigate to="/operaciones/proveedores" replace />} />

        {/* Inventario */}
        <Route path="inventario/productos" element={<ProductosPage />} />
        <Route path="inventario/productos/linced" element={<ProductosPage submoduloInicial="linced" />} />
        <Route path="inventario/productos/materiales" element={<ProductosPage submoduloInicial="materiales" />} />
        <Route path="inventario/almacenes" element={<AlmacenesPage />} />
        <Route path="inventario/kardex" element={<KardexPage />} />
        <Route path="inventario/movimientos" element={<MovimientosPage />} />

        {/* Logística (Fase 2) */}
        <Route
          path="logistica"
          element={
            <StaffLogisticoOnly>
              <LogisticaPage />
            </StaffLogisticoOnly>
          }
        />
        <Route
          path="logistica/mapa"
          element={
            <StaffLogisticoOnly>
              <LogisticaPage pestanaInicial="mapa" />
            </StaffLogisticoOnly>
          }
        />
        <Route
          path="logistica/ubicaciones"
          element={
            <StaffLogisticoOnly>
              <LogisticaPage pestanaInicial="ubicaciones" />
            </StaffLogisticoOnly>
          }
        />
        <Route
          path="logistica/rutas"
          element={
            <StaffLogisticoOnly>
              <LogisticaPage pestanaInicial="rutas" />
            </StaffLogisticoOnly>
          }
        />
        <Route path="logistica/mi-ruta" element={<ConductorRutaPage />} />

        {/* Transporte */}
        <Route
          path="transporte/conductores"
          element={
            <StaffLogisticoOnly>
              <ConductoresPage />
            </StaffLogisticoOnly>
          }
        />
        <Route
          path="transporte/vehiculos"
          element={
            <StaffLogisticoOnly>
              <VehiculosPage />
            </StaffLogisticoOnly>
          }
        />
        <Route path="transporte" element={<Navigate to="/transporte/conductores" replace />} />

        {/* Documentos */}
        <Route path="documentos" element={<DocumentosPage />} />

        {/* Finanzas */}
        <Route path="finanzas/cobrar" element={<CuentasPage tipo="cobrar" />} />
        <Route path="finanzas/pagar" element={<CuentasPage tipo="pagar" />} />
        <Route path="finanzas/caja" element={<CajaPage />} />

        {/* Administración */}
        <Route
          path="administracion/auditoria"
          element={
            <AdminOnly>
              <AuditoriaPage />
            </AdminOnly>
          }
        />
        <Route
          path="configuracion"
          element={
            <AdminOnly>
              <ConfiguracionPage />
            </AdminOnly>
          }
        />
        <Route
          path="configuracion/roles"
          element={
            <AdminOnly>
              <RolesPermisosPage />
            </AdminOnly>
          }
        />

        {/* Redirección por defecto */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
