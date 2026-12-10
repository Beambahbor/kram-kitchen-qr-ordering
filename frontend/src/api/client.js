const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Restaurant & Menu
  getRestaurant: () => request('/restaurant'),
  updateRestaurant: (payload) =>
    request('/restaurant', { method: 'PUT', body: JSON.stringify(payload) }),
  getMenu: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/menu${qs ? `?${qs}` : ''}`);
  },
  createMenuItem: (payload) =>
    request('/menu', { method: 'POST', body: JSON.stringify(payload) }),
  updateMenuItem: (id, payload) =>
    request(`/menu/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleMenuAvailability: (id, is_available) =>
    request(`/menu/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ is_available }),
    }),
  deleteMenuItem: (id) => request(`/menu/${id}`, { method: 'DELETE' }),

  // Tables
  getTables: () => request('/tables'),
  getTableSession: (code) => request(`/tables/${encodeURIComponent(code)}`),
  createTable: (payload) =>
    request('/tables', { method: 'POST', body: JSON.stringify(payload) }),
  payTableBill: (code, payment_method) =>
    request(`/tables/${encodeURIComponent(code)}/pay`, {
      method: 'POST',
      body: JSON.stringify({ payment_method }),
    }),
  clearTable: (code) =>
    request(`/tables/${encodeURIComponent(code)}/clear`, { method: 'POST' }),

  // Orders
  getOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/orders${qs ? `?${qs}` : ''}`);
  },
  createOrder: (payload) =>
    request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (id, payload) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Service Calls
  getServiceCalls: (status = 'pending') =>
    request(`/service-calls?status=${encodeURIComponent(status)}`),
  createServiceCall: (payload) =>
    request('/service-calls', { method: 'POST', body: JSON.stringify(payload) }),
  resolveServiceCall: (id) =>
    request(`/service-calls/${id}/resolve`, { method: 'PATCH' }),

  // Admin
  getAdminStats: () => request('/admin/stats'),
};
