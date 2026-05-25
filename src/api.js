const API_BASE = '/api';

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload;
}

export const api = {
  getPublicData: () => request('/public/site-data'),
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: (token) => request('/me', { token }),
  createBooking: (data, token) => request('/bookings', { method: 'POST', body: data, token }),
  createReview: (data, token) => request('/reviews', { method: 'POST', body: data, token }),
  ownerOverview: (token) => request('/owner/overview', { token }),
  savePackage: (data, token) => request('/owner/packages', { method: 'POST', body: data, token }),
  updatePackage: (id, data, token) => request(`/owner/packages/${id}`, { method: 'PUT', body: data, token }),
  deletePackage: (id, token) => request(`/owner/packages/${id}`, { method: 'DELETE', token }),
  saveGalleryItem: (data, token) => request('/owner/gallery', { method: 'POST', body: data, token }),
  updateGalleryItem: (id, data, token) => request(`/owner/gallery/${id}`, { method: 'PUT', body: data, token }),
  deleteGalleryItem: (id, token) => request(`/owner/gallery/${id}`, { method: 'DELETE', token })
};
