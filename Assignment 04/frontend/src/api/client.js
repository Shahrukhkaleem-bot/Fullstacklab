// One place that talks to the NestJS API: adds the token, unwraps
// { success, data, requestId } and turns every failure into an ApiError.
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

let accessToken = null;
let handleExpired = () => {};

export function setAccessToken(token) { accessToken = token; }
export function onSessionExpired(handler) { handleExpired = handler; }

export async function api(path, { method = 'GET', body } = {}) {
  const sentToken = accessToken;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(sentToken && { Authorization: `Bearer ${sentToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the backend is running.', 0);
  }
  const payload = await response.json().catch(() => null);
  if (response.ok && payload?.success) return payload.data;

  // Ignore late replies that belong to an earlier session.
  if (response.status === 401 && sentToken && sentToken === accessToken) handleExpired();
  const message = [payload?.message].flat().filter(Boolean).join('. ');
  throw new ApiError(message || 'The server could not complete the request. Is the backend running?', response.status);
}

/** Builds "?a=1&b=2", skipping empty values. */
export function query(params) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== '' && value != null));
  return search.size ? `?${search}` : '';
}
