const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, '');
let token = null;
export const setToken = value => { token = value; };
export async function api(path, options = {}) {
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_URL}${path}`, { ...options, signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) { token = null; window.dispatchEvent(new Event('certichain:unauthorized')); }
    if (!response.ok || body.success === false) { const error = new Error(body.message || 'Request failed'); error.code = body.error?.code || 'REQUEST_FAILED'; error.status = response.status; error.data = body.data; throw error; }
    return body.data;
  } catch (error) { if (error.name === 'AbortError') throw new Error('The request timed out. Please retry.'); throw error; }
  finally { clearTimeout(timeout); }
}
export const apiErrorMessage = e => ({ CERTIFICATE_ALREADY_EXISTS:'This certificate ID already exists.', CERTIFICATE_NOT_FOUND:'Certificate not found.', CERTIFICATE_ALREADY_REVOKED:'This certificate is already revoked.', NOT_AUTHORIZED:'Your organization is not allowed to perform this action.', VALIDATION_ERROR:'Please check the submitted information.', FABRIC_CONNECTION_FAILED:'The Fabric network is unavailable.', FABRIC_TRANSACTION_FAILED:'Fabric could not complete the transaction.' }[e.code] || e.message || 'An unexpected error occurred.');
