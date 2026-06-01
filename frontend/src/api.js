import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor: attach JWT access token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor: refresh token on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refresh = localStorage.getItem('refresh_token');
        if (!refresh) throw new Error('No refresh token');

        const res = await axios.post(`${API_BASE}/auth/refresh/`, {
          refresh,
        });

        localStorage.setItem('access_token', res.data.access);
        if (res.data.refresh) localStorage.setItem('refresh_token', res.data.refresh);
        originalRequest.headers.Authorization = `Bearer ${res.data.access}`;

        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ─── Auth ──────────────────────────────────
export const authAPI = {
  login: (username, password) =>
    api.post('/auth/login/', { username, password }),

  register: (data) =>
    api.post('/auth/register/', data),

  refresh: (refresh) =>
    api.post('/auth/refresh/', { refresh }),

  me: () =>
    api.get('/auth/me/'),
};

// ─── Reports ────────────────────────────────
export const reportsAPI = {
  list: () =>
    api.get('/reports/'),

  get: (id) =>
    api.get(`/reports/${id}/`),

  create: (data) =>
    api.post('/reports/', data),

  update: (id, data) =>
    api.put(`/reports/${id}/`, data),

  delete: (id) =>
    api.delete(`/reports/${id}/`),

  downloadPDF: (id) =>
    api.get(`/reports/${id}/pdf/`, { responseType: 'blob' }),
};

// ─── Admin ──────────────────────────────────
export const adminAPI = {
  list: () =>
    api.get('/admin/reports/'),

  get: (id) =>
    api.get(`/admin/reports/${id}/`),

  downloadPDF: (id) =>
    api.get(`/admin/reports/${id}/pdf/`, { responseType: 'blob' }),
};

export const templatesAPI = {
  listActive: () =>
    api.get('/templates/'),

  adminList: () =>
    api.get('/admin/templates/'),

  adminGet: (id) =>
    api.get(`/admin/templates/${id}/`),

  adminCreate: (data) =>
    api.post('/admin/templates/', data),

  adminUpdate: (id, data) =>
    api.put(`/admin/templates/${id}/`, data),

  adminDelete: (id) =>
    api.delete(`/admin/templates/${id}/`),
};

export const dynamicReportsAPI = {
  list: () =>
    api.get('/dynamic-reports/'),

  get: (id) =>
    api.get(`/dynamic-reports/${id}/`),

  create: (data) =>
    api.post('/dynamic-reports/', data),

  delete: (id) =>
    api.delete(`/dynamic-reports/${id}/`),

  downloadPDF: (id) =>
    api.get(`/dynamic-reports/${id}/pdf/`, { responseType: 'blob' }),

  adminList: () =>
    api.get('/admin/dynamic-reports/'),

  adminGet: (id) =>
    api.get(`/admin/dynamic-reports/${id}/`),

  adminDelete: (id) =>
    api.delete(`/admin/dynamic-reports/${id}/`),

  adminDownloadPDF: (id) =>
    api.get(`/admin/dynamic-reports/${id}/pdf/`, { responseType: 'blob' }),
};

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { downloadBlob };

export default api;
