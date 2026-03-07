const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_FILE_SIZE = 52_428_800; // 50 MB
const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/heic', 'image/webp']);

/** Creates a serialisable error object with HTTP status attached. */
export function apiError(code, message, hint, status = 400) {
  const err = { code, message, hint };
  Object.defineProperty(err, 'status', { value: status, enumerable: false });
  return err;
}

/** Reads and JSON-parses the request body. */
export function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(apiError('INVALID_JSON', 'Request body is not valid JSON.', 'Send a valid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}

export function validateName(name) {
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    throw apiError('VALIDATION_ERROR', 'Album name is required and must be non-empty.', 'Provide a non-empty name.');
  }
  if (name.trim().length > 200) {
    throw apiError('VALIDATION_ERROR', 'Album name must be 200 characters or fewer.', 'Shorten the name.');
  }
}

export function validateDate(date) {
  if (!date || !DATE_RE.test(date)) {
    throw apiError('VALIDATION_ERROR', `Date "${date}" is invalid. Expected YYYY-MM format.`, 'Use a format like 2025-07.');
  }
}

export { MAX_FILE_SIZE, ALLOWED_MIMES };
