import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

export function ProtectedRoute({ children, requireSuperAdmin = false, requireTenant = false, requiredModule = null }) {
  const { user, token } = useAuthStore();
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

  if (requiredModule && user.system_role !== 'super_admin') {
    const activeModules = user.tenant?.modules;
    if (Array.isArray(activeModules) && !activeModules.includes(requiredModule)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
