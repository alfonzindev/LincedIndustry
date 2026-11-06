import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import type { RolUsuario } from './types';
import { normalizarRol } from '../modules/administracion/roles.service';

interface RolGuardProps {
  children: ReactNode;
  rolesPermitidos: RolUsuario[];
  rutaFallback?: string;
}

/**
 * Componente guardián de rutas que verifica el rol del usuario autenticado.
 * Si el usuario no cuenta con el rol requerido, bloquea el acceso y redirige
 * a una ruta segura según su perfil (ej. conductores redirigidos fuera de módulos administrativos).
 */
export function RolGuard({ children, rolesPermitidos, rutaFallback }: RolGuardProps) {
  const { user, rol, perfil, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', color: '#64748b' }}>
        Verificando permisos de acceso…
      </div>
    );
  }

  // Si no hay usuario autenticado, redirigir al login
  if (!user) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  // Si la cuenta está expresamente desactivada por un administrador
  if (perfil && perfil.activo === false) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#f87171' }}>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Acceso denegado: Cuenta suspendida</h3>
        <p style={{ color: '#94a3b8' }}>Tu cuenta ha sido desactivada por la administración del sistema. Contacta con soporte.</p>
      </div>
    );
  }

  const rolNorm = normalizarRol(rol);
  const permitidosNorm = rolesPermitidos.map((x) => normalizarRol(x));

  // Si el usuario no tiene rol asignado o su rol no está autorizado
  if (!rol || !permitidosNorm.includes(rolNorm)) {
    // Si es conductor intentando entrar a zona administrativa, enviar a su vista asignada
    if (rolNorm === 'conductor') {
      return <Navigate to={rutaFallback || '/logistica/mi-ruta'} replace />;
    }

    // Para cualquier otro rol no autorizado, enviar al dashboard o fallback
    return <Navigate to={rutaFallback || '/'} replace />;
  }

  return <>{children}</>;
}

/** Acceso exclusivo para administradores del sistema */
export function AdminOnly({ children, rutaFallback }: { children: ReactNode; rutaFallback?: string }) {
  return (
    <RolGuard rolesPermitidos={['administrador']} rutaFallback={rutaFallback}>
      {children}
    </RolGuard>
  );
}

/** Acceso para administradores y operadores logísticos (Staff) */
export function StaffLogisticoOnly({ children, rutaFallback }: { children: ReactNode; rutaFallback?: string }) {
  return (
    <RolGuard rolesPermitidos={['administrador', 'operador', 'operador_logistico']} rutaFallback={rutaFallback}>
      {children}
    </RolGuard>
  );
}

/** Acceso para conductores */
export function ConductorOnly({ children, rutaFallback }: { children: ReactNode; rutaFallback?: string }) {
  return (
    <RolGuard rolesPermitidos={['conductor']} rutaFallback={rutaFallback}>
      {children}
    </RolGuard>
  );
}
