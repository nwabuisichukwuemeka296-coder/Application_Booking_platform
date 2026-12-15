function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken() {
  return localStorage.getItem('craftslot_token');
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('craftslot_token', token);
  } else {
    localStorage.removeItem('craftslot_token');
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON error or empty response body
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${response.status}`,
      response.status,
      data?.code || 'REQUEST_FAILED'
    );
  }

  return data;
}

export const healthApi = {
  check: () => request('/health'),
};

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
};

export const providersApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, v);
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/providers${suffix}`);
  },
  catalogServices: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, v);
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/providers/catalog/services${suffix}`);
  },
  getById: (id) => request(`/providers/${id}`),
  getSlots: (id, date, serviceId) => {
    const qs = new URLSearchParams({ date });
    if (serviceId) qs.set('serviceId', String(serviceId));
    return request(`/providers/${id}/slots?${qs.toString()}`);
  },
  updateMyProfile: (payload) =>
    request('/providers/me/profile', { method: 'PUT', body: JSON.stringify(payload) }),
};

export const servicesApi = {
  mine: () => request('/services/mine'),
  create: (payload) => request('/services', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/services/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/services/${id}`, { method: 'DELETE' }),
};

export const availabilityApi = {
  mine: () => request('/availability/mine'),
  create: (payload) => request('/availability', { method: 'POST', body: JSON.stringify(payload) }),
  toggle: (id) => request(`/availability/${id}/toggle`, { method: 'PATCH' }),
  remove: (id) => request(`/availability/${id}`, { method: 'DELETE' }),
  blockedDates: () => request('/availability/blocked-dates'),
  addBlockedDate: (payload) =>
    request('/availability/blocked-dates', { method: 'POST', body: JSON.stringify(payload) }),
  removeBlockedDate: (id) => request(`/availability/blocked-dates/${id}`, { method: 'DELETE' }),
};

export const appointmentsApi = {
  mine: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/appointments/mine${qs ? `?${qs}` : ''}`);
  },
  create: (payload) => request('/appointments', { method: 'POST', body: JSON.stringify(payload) }),
  updateStatus: (id, status, reason = '') =>
    request(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),
};
