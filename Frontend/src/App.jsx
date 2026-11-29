import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import { ProtectedRoute } from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ClientsPage from './pages/clients/ClientsPage';
import ClientFormPage from './pages/clients/ClientFormPage';
import ClientDetailPage from './pages/clients/ClientDetailPage';
import PetsPage from './pages/pets/PetsPage';
import PetFormPage from './pages/pets/PetFormPage';
import PetDetailPage from './pages/pets/PetDetailPage';
import AppointmentsPage from './pages/appointments/AppointmentsPage';
import AppointmentFormPage from './pages/appointments/AppointmentFormPage';
import ConsultationsPage from './pages/consultations/ConsultationsPage';
import ConsultationFormPage from './pages/consultations/ConsultationFormPage';
import SalesPage from './pages/sales/SalesPage';
import InventoryPage from './pages/inventory/InventoryPage';
import ReportsPage from './pages/reports/ReportsPage';
import SettingsPage from './pages/settings/SettingsPage';
import GroomingPage from './pages/grooming/GroomingPage';
import HotelPage from './pages/hotel/HotelPage';
import HospitalizationPage from './pages/hospitalization/HospitalizationPage';
import WhatsAppPage from './pages/whatsapp/WhatsAppPage';
import TelemedicinePage from './pages/telemedicine/TelemedicinePage';
import AdminDashboard from './pages/admin/AdminDashboard';
import TenantsPage from './pages/admin/TenantsPage';
import TenantCreatePage from './pages/admin/TenantCreatePage';
import TenantDetailPage from './pages/admin/TenantDetailPage';
import PlansPage from './pages/admin/PlansPage';
import PaymentsPage from './pages/admin/PaymentsPage';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/*" element={
            <ProtectedRoute>
              <AppLayout>
                <Routes>
                  <Route path="/dashboard"         element={<DashboardPage />} />
                  <Route path="/clients"           element={<ProtectedRoute requireTenant requiredModule="clients"><ClientsPage /></ProtectedRoute>} />
                  <Route path="/clients/new"       element={<ProtectedRoute requireTenant requiredModule="clients"><ClientFormPage /></ProtectedRoute>} />
                  <Route path="/clients/:id"       element={<ProtectedRoute requireTenant requiredModule="clients"><ClientDetailPage /></ProtectedRoute>} />
                  <Route path="/clients/:id/edit"  element={<ProtectedRoute requireTenant requiredModule="clients"><ClientFormPage /></ProtectedRoute>} />
                  <Route path="/pets"              element={<ProtectedRoute requireTenant requiredModule="pets"><PetsPage /></ProtectedRoute>} />
                  <Route path="/pets/new"          element={<ProtectedRoute requireTenant requiredModule="pets"><PetFormPage /></ProtectedRoute>} />
                  <Route path="/pets/:id"          element={<ProtectedRoute requireTenant requiredModule="pets"><PetDetailPage /></ProtectedRoute>} />
                  <Route path="/pets/:id/edit"     element={<ProtectedRoute requireTenant requiredModule="pets"><PetFormPage /></ProtectedRoute>} />
                  <Route path="/appointments"      element={<ProtectedRoute requireTenant requiredModule="appointments"><AppointmentsPage /></ProtectedRoute>} />
                  <Route path="/appointments/new"  element={<ProtectedRoute requireTenant requiredModule="appointments"><AppointmentFormPage /></ProtectedRoute>} />
                  <Route path="/consultations"     element={<ProtectedRoute requireTenant requiredModule="consultations"><ConsultationsPage /></ProtectedRoute>} />
                  <Route path="/consultations/new" element={<ProtectedRoute requireTenant requiredModule="consultations"><ConsultationFormPage /></ProtectedRoute>} />
                  <Route path="/sales"             element={<ProtectedRoute requireTenant requiredModule="sales"><SalesPage /></ProtectedRoute>} />
                  <Route path="/inventory"         element={<ProtectedRoute requireTenant requiredModule="inventory"><InventoryPage /></ProtectedRoute>} />
                  <Route path="/reports"           element={<ProtectedRoute requireTenant requiredModule="reports"><ReportsPage /></ProtectedRoute>} />
                  <Route path="/grooming"          element={<ProtectedRoute requireTenant requiredModule="grooming"><GroomingPage /></ProtectedRoute>} />
                  <Route path="/hotel"             element={<ProtectedRoute requireTenant requiredModule="hotel"><HotelPage /></ProtectedRoute>} />
                  <Route path="/hospitalization"   element={<ProtectedRoute requireTenant requiredModule="hospitalization"><HospitalizationPage /></ProtectedRoute>} />
                  <Route path="/whatsapp"          element={<ProtectedRoute requireTenant requiredModule="whatsapp"><WhatsAppPage /></ProtectedRoute>} />
                  <Route path="/telemedicine"      element={<ProtectedRoute requireTenant requiredModule="telemedicina"><TelemedicinePage /></ProtectedRoute>} />
                  <Route path="/settings"          element={<ProtectedRoute requireTenant><SettingsPage /></ProtectedRoute>} />

                  {/* Super Admin */}
                  <Route path="/admin/dashboard" element={
                    <ProtectedRoute requireSuperAdmin><AdminDashboard /></ProtectedRoute>
                  } />
                  <Route path="/admin/tenants" element={
                    <ProtectedRoute requireSuperAdmin><TenantsPage /></ProtectedRoute>
                  } />
                  <Route path="/admin/tenants/new" element={
                    <ProtectedRoute requireSuperAdmin><TenantCreatePage /></ProtectedRoute>
                  } />
                  <Route path="/admin/tenants/:id" element={
                    <ProtectedRoute requireSuperAdmin><TenantDetailPage /></ProtectedRoute>
                  } />
                  <Route path="/admin/plans" element={
                    <ProtectedRoute requireSuperAdmin><PlansPage /></ProtectedRoute>
                  } />
                  <Route path="/admin/payments" element={
                    <ProtectedRoute requireSuperAdmin><PaymentsPage /></ProtectedRoute>
                  } />

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </AppLayout>
            </ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: { borderRadius: '12px', fontSize: '14px' },
          success: { iconTheme: { primary: '#16a34a', secondary: '#fff' } },
          error:   { iconTheme: { primary: '#dc2626', secondary: '#fff' } },
        }}
      />
    </QueryClientProvider>
  );
}

export default App;
