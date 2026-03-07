/** Minimal URL router: matches method + path pattern, extracts params. */

export function createRouter() {
  const routes = [];

  const router = {
    get: (pattern, handler) => routes.push({ method: 'GET', pattern, handler }),
    post: (pattern, handler) => routes.push({ method: 'POST', pattern, handler }),
    put: (pattern, handler) => routes.push({ method: 'PUT', pattern, handler }),
    patch: (pattern, handler) => routes.push({ method: 'PATCH', pattern, handler }),
    delete: (pattern, handler) => routes.push({ method: 'DELETE', pattern, handler }),

    /** Dispatch req/res to the first matching route. Returns true if matched. */
    dispatch(req, res) {
      const url = new URL(req.url, 'http://localhost');
      const pathname = url.pathname;

      for (const route of routes) {
        if (route.method !== req.method) continue;
        const params = matchPattern(route.pattern, pathname);
        if (params === null) continue;

        req.params = params;
        req.query = Object.fromEntries(url.searchParams);
        route.handler(req, res);
        return true;
      }
      return false;
    },
  };

  return router;
}

/**
 * Match a path pattern like `/api/albums/:id` against an actual pathname.
 * Returns an object of named params, or null if no match.
 */
function matchPattern(pattern, pathname) {
  const patternParts = pattern.split('/');
  const pathParts = pathname.split('/');

  if (patternParts.length !== pathParts.length) return null;

  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) {
      params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return params;
}
