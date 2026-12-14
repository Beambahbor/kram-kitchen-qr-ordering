const API_BASE = '/api';
const STAFF_TOKEN_KEY = 'sailom_staff_token';

export function getStaffToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(STAFF_TOKEN_KEY) || '';
}

export function setStaffToken(token) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(STAFF_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(STAFF_TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const { auth = false, headers = {}, ...rest } = options;
  const token = auth ? getStaffToken() : '';
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      ...authHeader,
      ...headers,
    },
    ...rest,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Staff Auth
  staffLogin: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  staffMe: () => request('/auth/me', { auth: true }),
  getStaffUsers: () => request('/auth/staff', { auth: true }),
  createStaffUser: (payload) =>
    request('/auth/staff', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  deleteStaffUser: (id) =>
    request(`/auth/staff/${id}`, { method: 'DELETE', auth: true }),

  // Restaurant & Menu
  getRestaurant: () => request('/restaurant'),
  updateRestaurant: (payload) =>
    request('/restaurant', { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
  getMenu: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/menu${qs ? `?${qs}` : ''}`);
  },
  createMenuItem: (payload) =>
    request('/menu', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  updateMenuItem: (id, payload) =>
    request(`/menu/${id}`, { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
  toggleMenuAvailability: (id, is_available) =>
    request(`/menu/${id}/availability`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ is_available }),
    }),
  deleteMenuItem: (id) => request(`/menu/${id}`, { method: 'DELETE', auth: true }),
  uploadMenuImage: async (file) => {
    const token = getStaffToken();
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/upload/menu-image`, {
      method: 'POST',
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Upload failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  // Tables
  getTables: () => request('/tables'),
  getTableSession: (code, qrToken = '') => {
    const qs = qrToken ? `?token=${encodeURIComponent(qrToken)}` : '';
    return request(`/tables/${encodeURIComponent(code)}${qs}`);
  },
  createTable: (payload) =>
    request('/tables', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  deleteTable: (code) =>
    request(`/tables/${encodeURIComponent(code)}`, { method: 'DELETE', auth: true }),
  payTableBill: (code, payment_method, qr_token = '') =>
    request(`/tables/${encodeURIComponent(code)}/pay`, {
      method: 'POST',
      body: JSON.stringify({ payment_method, qr_token }),
    }),
  clearTable: (code) =>
    request(`/tables/${encodeURIComponent(code)}/clear`, { method: 'POST', auth: true }),
  rotateTableQr: (code) =>
    request(`/tables/${encodeURIComponent(code)}/rotate-qr`, { method: 'POST', auth: true }),

  // Orders
  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/orders${qs ? `?${qs}` : ''}`, { auth: true });
  },
  createOrder: (payload) =>
    request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (id, payload) =>
    request(`/orders/${id}/status`, { method: 'PATCH', auth: true, body: JSON.stringify(payload) }),

  // Service Calls
  getServiceCalls: (status = 'pending') =>
    request(`/service-calls?status=${encodeURIComponent(status)}`, { auth: true }),
  createServiceCall: (payload) =>
    request('/service-calls', { method: 'POST', body: JSON.stringify(payload) }),
  resolveServiceCall: (id) =>
    request(`/service-calls/${id}/resolve`, { method: 'PATCH', auth: true }),

  // Admin & Analytics
  getAdminDashboard: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/dashboard${qs ? `?${qs}` : ''}`, { auth: true });
  },
  getAdminStats: () => request('/admin/stats', { auth: true }),
  getAdminAnalytics: () => request('/admin/analytics', { auth: true }),
  getAdminAuditLogs: () => request('/admin/audit-logs', { auth: true }),
};
