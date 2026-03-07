/**
 * REST API client.
 * All methods parse JSON and throw an ApiError on non-2xx responses.
 */

export class ApiError extends Error {
  constructor(code, message, hint) {
    super(message);
    this.code = code;
    this.hint = hint;
  }
}

async function request(method, path, body = undefined) {
  const opts = {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
  };
  if (body !== undefined) opts.body = JSON.stringify(body);

  const res = await fetch(path, opts);

  if (res.status === 204) return null;

  const data = await res.json();

  if (!res.ok) {
    const err = data.error ?? {};
    throw new ApiError(err.code ?? 'UNKNOWN', err.message ?? 'An error occurred.', err.hint ?? '');
  }

  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};
