import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('foodbridge_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data || {};
    const message =
      data.error || data.message || error.message || 'Something went wrong';
    const normalized = new Error(message);
    normalized.status = error.response?.status;
    normalized.code = data.code;
    normalized.data = data;
    return Promise.reject(normalized);
  }
);

export const authApi = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }).then((r) => r.data),
  resendVerification: (email) =>
    api.post('/auth/resend-verification', { email }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (data) => api.patch('/auth/profile', data).then((r) => r.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (data) => api.post('/auth/reset-password', data).then((r) => r.data),
  submitNgoVerification: (data) => api.patch('/auth/verify-request', data).then((r) => r.data),
};

export const donationApi = {
  list: (params = {}) => api.get('/donations', { params }).then((r) => r.data),
  getById: (id) => api.get(`/donations/${id}`).then((r) => r.data),
  create: (data) => api.post('/donations', data).then((r) => r.data),
  update: (id, data) => api.patch(`/donations/${id}`, data).then((r) => r.data),
  cancel: (id) => api.delete(`/donations/${id}`).then((r) => r.data),
};

export const reservationApi = {
  list: (params = {}) => api.get('/reservations', { params }).then((r) => r.data),
  create: (data) => api.post('/reservations', data).then((r) => r.data),
  respond: (id, data) => api.patch(`/reservations/${id}/respond`, data).then((r) => r.data),
  confirmPickup: (id) => api.patch(`/reservations/${id}/pickup`).then((r) => r.data),
  complete: (id) => api.patch(`/reservations/${id}/complete`).then((r) => r.data),
  withdraw: (id) => api.patch(`/reservations/${id}/withdraw`).then((r) => r.data),
};

export const userApi = {
  stats: () => api.get('/users/stats').then((r) => r.data),
  list: (params = {}) => api.get('/users', { params }).then((r) => r.data),
  verify: (id, verificationStatus) =>
    api.patch(`/users/${id}/verify`, { verificationStatus }).then((r) => r.data),
};

export const reportApi = {
  list: (params = {}) => api.get('/reports', { params }).then((r) => r.data),
  create: (data) => api.post('/reports', data).then((r) => r.data),
  resolve: (id, data) => api.patch(`/reports/${id}/resolve`, data).then((r) => r.data),
};


export const organizationApi = {
  list: (params = {}) => api.get('/organizations', { params }).then((r) => r.data),
  // A unique `_ts` makes every live-NGO search a distinct URL, so the browser can
  // never answer with "304 Not Modified" and reuse a stale (e.g. old
  // OpenStreetMap) result instead of the current Google Places response.
  nearbyPlaces: (params = {}) =>
    api
      .get('/organizations/nearby-places', { params: { ...params, _ts: Date.now() } })
      .then((r) => r.data),
};

export const geoApi = {
  reverseGeocode: async (lat, lng) => {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) throw new Error('Unable to fetch address from OpenStreetMap');
    const data = await res.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  },
};
export default api;



