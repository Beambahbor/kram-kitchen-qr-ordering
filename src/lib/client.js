const API_BASE = '/api';

// Staff auth now uses HttpOnly session cookies set by /api/auth/login and cleared by /api/auth/logout.
// Keep legacy helper exports as safe no-ops to avoid breaking any callers.
export function getStaffToken() {
  return '';
}

export function setStaffToken() {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('sailom_staff_token');
    } catch {
      // Ignore storage errors
    }
  }
}

async function request(path, options = {}) {
  const { auth = false, publicCache = false, headers = {}, ...rest } = options;

  const res = await fetch(`${API_BASE}${path}`, {
    cache: publicCache ? 'default' : 'no-store',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(publicCache ? {} : { 'Cache-Control': 'no-cache' }),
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

function sanitizeHeaderToken(token) {
  return String(token || '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

export const api = {
  // Staff Auth
  staffLogin: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  staffLogout: () => request('/auth/logout', { method: 'POST' }),
  staffMe: () => request('/auth/me', { auth: true }),
  getStaffUsers: () => request('/auth/staff', { auth: true }),
  createStaffUser: (payload) =>
    request('/auth/staff', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  updateStaffPassword: (id, payload) =>
    request(`/auth/staff/${id}`, { method: 'PATCH', auth: true, body: JSON.stringify(payload) }),
  deleteStaffUser: (id) =>
    request(`/auth/staff/${id}`, { method: 'DELETE', auth: true }),

  // Restaurant & Menu
  getRestaurant: () => request('/restaurant', { publicCache: true }),
  updateRestaurant: (payload) =>
    request('/restaurant', { method: 'PUT', auth: true, body: JSON.stringify(payload) }),
  getMenu: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/menu${qs ? `?${qs}` : ''}`, { publicCache: !qs });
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
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/upload/menu-image`, {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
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
    const safeToken = sanitizeHeaderToken(qrToken);
    const headers = safeToken ? { 'X-Table-Token': safeToken } : {};
    return request(`/tables/${encodeURIComponent(code)}`, { headers });
  },
  createTable: (payload) =>
    request('/tables', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  deleteTable: (code) =>
    request(`/tables/${encodeURIComponent(code)}`, { method: 'DELETE', auth: true }),
  payTableBill: (code, payment_method, qr_token = '', expected_total = null) => {
    const safeToken = sanitizeHeaderToken(qr_token);
    const headers = safeToken ? { 'X-Table-Token': safeToken } : {};
    return request(`/tables/${encodeURIComponent(code)}/pay`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        payment_method,
        ...(expected_total !== null && expected_total !== undefined ? { expected_total } : {}),
      }),
    });
  },
  clearTable: (code, payment_method = 'cash') =>
    request(`/tables/${encodeURIComponent(code)}/clear`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ payment_method }),
    }),
  rotateTableQr: (code) =>
    request(`/tables/${encodeURIComponent(code)}/rotate-qr`, { method: 'POST', auth: true }),

  // Orders
  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/orders${qs ? `?${qs}` : ''}`, { auth: true });
  },
  createOrder: (payload) => {
    const { qr_token, ...body } = payload || {};
    const safeToken = sanitizeHeaderToken(qr_token);
    const headers = safeToken ? { 'X-Table-Token': safeToken } : {};
    return request('/orders', { method: 'POST', headers, body: JSON.stringify(body) });
  },
  updateOrderStatus: (id, payload) =>
    request(`/orders/${id}/status`, { method: 'PATCH', auth: true, body: JSON.stringify(payload) }),

  // Service Calls
  getServiceCalls: (status = 'pending') =>
    request(`/service-calls?status=${encodeURIComponent(status)}`, { auth: true }),
  createServiceCall: (payload) => {
    const { qr_token, ...body } = payload || {};
    const safeToken = sanitizeHeaderToken(qr_token);
    const headers = safeToken ? { 'X-Table-Token': safeToken } : {};
    return request('/service-calls', { method: 'POST', headers, body: JSON.stringify(body) });
  },
  resolveServiceCall: (id) =>
    request(`/service-calls/${id}/resolve`, { method: 'PATCH', auth: true }),

  // Admin & Analytics
  getAdminDashboard: (params = {}, options = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/dashboard${qs ? `?${qs}` : ''}`, { auth: true, ...options });
  },
  getAdminStats: () => request('/admin/stats', { auth: true }),
  getAdminAnalytics: () => request('/admin/analytics', { auth: true }),
  getAdminAuditLogs: () => request('/admin/audit-logs', { auth: true }),
};
