import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

export const openPdfWithAuth = async (path) => {
  const res = await api.get(path, { responseType: 'blob' });
  const blob = new Blob([res.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
};

// --- Auth ---
export const authApi = {
  login:          (data) => api.post('/auth/login', data),
  logout:         ()     => api.post('/auth/logout'),
  me:             ()     => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

// --- Search ---
export const searchApi = {
  global: (q) => api.get('/v1/search', { params: { q } }),
};

// --- Clients ---
export const clientsApi = {
  list:          (params) => api.get('/v1/clients', { params }),
  get:           (id)     => api.get(`/v1/clients/${id}`),
  create:        (data)   => api.post('/v1/clients', data),
  update:        (id, d)  => api.put(`/v1/clients/${id}`, d),
  delete:        (id)     => api.delete(`/v1/clients/${id}`),
  pets:          (id)     => api.get(`/v1/clients/${id}/pets`),
  addContact:    (id, d)  => api.post(`/v1/clients/${id}/contacts`, d),
  deleteContact: (id, cid)=> api.delete(`/v1/clients/${id}/contacts/${cid}`),
};

// --- Pets ---
export const petsApi = {
  list:           (params) => api.get('/v1/pets', { params }),
  get:            (id)     => api.get(`/v1/pets/${id}`),
  create:         (data)   => api.post('/v1/pets', data),
  update:         (id, d)  => api.put(`/v1/pets/${id}`, d),
  delete:         (id)     => api.delete(`/v1/pets/${id}`),
  medicalHistory: (id, p)  => api.get(`/v1/pets/${id}/medical-history`, { params: p }),
  weightHistory:  (id)     => api.get(`/v1/pets/${id}/weight-history`),
  vaccinations:   (id)     => api.get(`/v1/pets/${id}/vaccinations`),
  addVaccination: (id, d)  => api.post(`/v1/pets/${id}/vaccinations`, d),
};

// --- Appointments ---
export const appointmentsApi = {
  list:   (params) => api.get('/v1/appointments', { params }),
  today:  ()       => api.get('/v1/appointments/today/list'),
  get:    (id)     => api.get(`/v1/appointments/${id}`),
  create: (data)   => api.post('/v1/appointments', data),
  update: (id, d)  => api.put(`/v1/appointments/${id}`, d),
  delete: (id)     => api.delete(`/v1/appointments/${id}`),
};

// --- Consultations ---
export const consultationsApi = {
  list:   (params) => api.get('/v1/consultations', { params }),
  get:    (id)     => api.get(`/v1/consultations/${id}`),
  create: (data)   => api.post('/v1/consultations', data),
  update: (id, d)  => api.put(`/v1/consultations/${id}`, d),
};

// --- Sales & Cash Registers ---
export const salesApi = {
  list:       (params) => api.get('/v1/sales', { params }),
  get:        (id)     => api.get(`/v1/sales/${id}`),
  create:     (data)   => api.post('/v1/sales', data),
  update:     (id, d)  => api.put(`/v1/sales/${id}`, d),
  delete:     (id)     => api.delete(`/v1/sales/${id}`),
  addPayment: (id, d)  => api.post(`/v1/sales/${id}/payments`, d),
};

export const cashApi = {
  current: ()       => api.get('/v1/cash-registers/current'),
  list:    ()       => api.get('/v1/cash-registers'),
  open:    (data)   => api.post('/v1/cash-registers/open', data),
  close:   (id, d)  => api.post(`/v1/cash-registers/${id}/close`, d),
};

// --- Inventory & Products ---
export const productsApi = {
  list:          (params) => api.get('/v1/products', { params }),
  get:           (id)     => api.get(`/v1/products/${id}`),
  create:        (data)   => api.post('/v1/products', data),
  update:        (id, d)  => api.put(`/v1/products/${id}`, d),
  delete:        (id)     => api.delete(`/v1/products/${id}`),
  adjustStock:   (id, d)  => api.post(`/v1/products/${id}/adjust-stock`, d),
  categories:    ()       => api.get('/v1/products/categories'),
  createCategory:(d)      => api.post('/v1/products/categories', d),
  suppliers:     ()       => api.get('/v1/products/suppliers'),
  createSupplier:(d)      => api.post('/v1/products/suppliers', d),
};

// --- Reports ---
export const reportsApi = {
  summary: (params) => api.get('/v1/reports/summary', { params }),
};

// --- Extra Modules ---
export const groomingApi = {
  list:   (params) => api.get('/v1/grooming', { params }),
  create: (data)   => api.post('/v1/grooming', data),
  update: (id, d)  => api.put(`/v1/grooming/${id}`, d),
  delete: (id)     => api.delete(`/v1/grooming/${id}`),
};

export const hotelApi = {
  list:   (params) => api.get('/v1/hotel', { params }),
  create: (data)   => api.post('/v1/hotel', data),
  update: (id, d)  => api.put(`/v1/hotel/${id}`, d),
  delete: (id)     => api.delete(`/v1/hotel/${id}`),
};

export const hospitalizationApi = {
  list:   (params) => api.get('/v1/hospitalization', { params }),
  create: (data)   => api.post('/v1/hospitalization', data),
  update: (id, d)  => api.put(`/v1/hospitalization/${id}`, d),
  delete: (id)     => api.delete(`/v1/hospitalization/${id}`),
};

export const whatsappApi = {
  sessionStatus:     ()       => api.get('/v1/whatsapp/session'),
  connectSession:    (data)   => api.post('/v1/whatsapp/session/connect', data),
  disconnectSession: ()       => api.post('/v1/whatsapp/session/disconnect'),
  list:              (params) => api.get('/v1/whatsapp', { params }),
  create:            (data)   => api.post('/v1/whatsapp', data),
  send:              (id)     => api.post(`/v1/whatsapp/${id}/send`),
  delete:            (id)     => api.delete(`/v1/whatsapp/${id}`),
};

export const telemedicineApi = {
  list:   (params) => api.get('/v1/telemedicine', { params }),
  create: (data)   => api.post('/v1/telemedicine', data),
  update: (id, d)  => api.put(`/v1/telemedicine/${id}`, d),
  delete: (id)     => api.delete(`/v1/telemedicine/${id}`),
};

// --- Settings ---
export const settingsApi = {
  clinic:               ()       => api.get('/v1/settings/clinic'),
  updateClinic:         (d)      => api.put('/v1/settings/clinic', d),
  branches:             ()       => api.get('/v1/settings/branches'),
  createBranch:         (d)      => api.post('/v1/settings/branches', d),
  updateBranch:         (id, d)  => api.put(`/v1/settings/branches/${id}`, d),
  users:                ()       => api.get('/v1/settings/users'),
  planInfo:             ()       => api.get('/v1/settings/plan-info'),
  createUser:           (d)      => api.post('/v1/settings/users', d),
  updateUser:           (id, d)  => api.put(`/v1/settings/users/${id}`, d),
  veterinarians:        ()       => api.get('/v1/settings/veterinarians'),
  roles:                ()       => api.get('/v1/settings/roles'),
  createRole:           (d)      => api.post('/v1/settings/roles', d),
  updateRole:           (id, d)  => api.put(`/v1/settings/roles/${id}`, d),
  appointmentTypes:     ()       => api.get('/v1/settings/appointment-types'),
  createAppointmentType:(d)      => api.post('/v1/settings/appointment-types', d),
};

// --- Dashboard & Catalogs ---
export const dashboardApi = {
  get: (params) => api.get('/v1/dashboard', { params }),
};

export const speciesApi = {
  list: () => api.get('/v1/species'),
};

// --- Admin API (Super Admin completo) ---
export const adminApi = {
  // Dashboard (RF-SA-10..15)
  dashboard:    (params)   => api.get('/admin/dashboard', { params }),
  auditLogs:    (params)   => api.get('/admin/audit-logs', { params }),

  // Planes (RF-SA-46..54)
  plans:            ()         => api.get('/admin/plans'),
  getPlan:          (id)       => api.get(`/admin/plans/${id}`),
  createPlan:       (data)     => api.post('/admin/plans', data),
  updatePlan:       (id, d)    => api.put(`/admin/plans/${id}`, d),
  updatePlanLimits: (id, l)    => api.put(`/admin/plans/${id}/limits`, { limits: l }),
  updatePlanModules:(id, ids)  => api.put(`/admin/plans/${id}/modules`, { module_ids: ids }),
  duplicatePlan:    (id)       => api.post(`/admin/plans/${id}/duplicate`),
  modules:          ()         => api.get('/admin/modules'),

  // Tenants (RF-SA-17..30)
  tenants:      (params)   => api.get('/admin/tenants', { params }),
  getTenant:    (id)       => api.get(`/admin/tenants/${id}`),
  createTenant: (data)     => api.post('/admin/tenants', data),
  updateTenant: (id, d)    => api.put(`/admin/tenants/${id}`, d),
  changeStatus: (id, data) => api.post(`/admin/tenants/${id}/status`, data),
  suspend:      (id, data) => api.post(`/admin/tenants/${id}/suspend`, data),
  reactivate:   (id)       => api.post(`/admin/tenants/${id}/reactivate`),
  addNote:      (id, data) => api.post(`/admin/tenants/${id}/notes`, data),
  storeAdmin:   (id, data) => api.post(`/admin/tenants/${id}/admins`, data),

  // Módulos (RF-SA-76..81)
  updateModules:(id, m)    => api.put(`/admin/tenants/${id}/modules`, { modules: m }),
  resetModules: (id)       => api.post(`/admin/tenants/${id}/modules/reset`),

  // Suscripciones (RF-SA-56..67)
  getSubscription:      (id)   => api.get(`/admin/tenants/${id}/subscription`),
  upsertSubscription:   (id,d) => api.put(`/admin/tenants/${id}/subscription`, d),
  markPastDue:          (id)   => api.post(`/admin/tenants/${id}/subscription/mark-past-due`),
  markPaid:             (id)   => api.post(`/admin/tenants/${id}/subscription/mark-paid`),
  cancelSubscription:   (id,d) => api.post(`/admin/tenants/${id}/subscription/cancel`, d),
  pauseSubscription:    (id)   => api.post(`/admin/tenants/${id}/subscription/pause`),
  resumeSubscription:   (id)   => api.post(`/admin/tenants/${id}/subscription/resume`),

  // Dominios (RF-SA-31..44)
  getDomains:   (id)       => api.get(`/admin/tenants/${id}/domains`),
  addDomain:    (id, data) => api.post(`/admin/tenants/${id}/domains`, data),
  toggleDomain: (domId, d) => api.patch(`/admin/domains/${domId}/toggle`, d),
  verifyDomain: (domId)    => api.post(`/admin/domains/${domId}/verify`),
  changeSlug:   (id, data) => api.put(`/admin/tenants/${id}/slug`, data),
  allDomains:   (params)   => api.get('/admin/domains', { params }),

  // Pagos y facturas (RF-SA-68..74)
  payments:        (params) => api.get('/admin/payments', { params }),
  createPayment:   (data)   => api.post('/admin/payments', data),
  approvePayment:  (id)     => api.post(`/admin/payments/${id}/approve`),
  rejectPayment:   (id, d)  => api.post(`/admin/payments/${id}/reject`, d),
  invoices:        (params) => api.get('/admin/invoices', { params }),
  invoicePdf:      (id)     => api.get(`/admin/invoices/${id}/pdf`, { responseType: 'blob' }),

  // Impersonación (RF-SA-88..93)
  impersonate: (id, data)  => api.post(`/admin/tenants/${id}/impersonate`, data),
};

// --- Auth 2FA ---
export const twoFaApi = {
  verify:  (data) => api.post('/auth/2fa/verify', data),
  setup:   ()     => api.post('/auth/2fa/setup'),
  confirm: (data) => api.post('/auth/2fa/confirm', data),
  disable: (data) => api.post('/auth/2fa/disable', data),
};
