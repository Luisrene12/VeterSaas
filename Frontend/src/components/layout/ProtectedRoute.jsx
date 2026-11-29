import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export function ProtectedRoute({ children, requireSuperAdmin = false, requireTenant = false, requiredModule = null, requiredPermission = null }) {
  const { user, token, hasPermission, isSuperAdmin } = useAuthStore();
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireSuperAdmin && user.system_role !== 'super_admin') {
    return <Navigate to="/dashboard" replace />;
  }

  if (requireTenant && !user.tenant_id) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  // Super admin y admin-owner (sin permisos explícitos asignados) ven todo
  const isAdmin = user.system_role === 'super_admin' || (user.roles?.includes('admin') && (!user.permissions || user.permissions.length === 0));

  if (requiredModule && !isAdmin) {
    const activeModules = user.tenant?.modules;
    if (Array.isArray(activeModules) && !activeModules.includes(requiredModule)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  if (requiredPermission && !isAdmin && Array.isArray(user.permissions) && user.permissions.length > 0) {
    if (!hasPermission(requiredPermission)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
