import { describe, it, expect } from 'vitest';
import { createRouter } from '../../server/router.js';

function makeReq(method, url) {
  return { method, url, params: null, query: null };
}

describe('createRouter', () => {
  it('returns object with HTTP method registrars and dispatch', () => {
    const router = createRouter();
    expect(typeof router.get).toBe('function');
    expect(typeof router.post).toBe('function');
    expect(typeof router.put).toBe('function');
    expect(typeof router.patch).toBe('function');
    expect(typeof router.delete).toBe('function');
    expect(typeof router.dispatch).toBe('function');
  });

  it('dispatches GET request to matching handler and returns true', () => {
    const router = createRouter();
    let called = false;
    router.get('/api/albums', () => { called = true; });
    const matched = router.dispatch(makeReq('GET', '/api/albums'), {});
    expect(matched).toBe(true);
    expect(called).toBe(true);
  });

  it('returns false when no route matches', () => {
    const router = createRouter();
    router.get('/api/albums', () => {});
    expect(router.dispatch(makeReq('GET', '/api/photos'), {})).toBe(false);
  });

  it('does not match GET route for POST request', () => {
    const router = createRouter();
    let called = false;
    router.get('/api/albums', () => { called = true; });
    router.dispatch(makeReq('POST', '/api/albums'), {});
    expect(called).toBe(false);
  });

  it('dispatches POST, PUT, PATCH, DELETE routes', () => {
    const router = createRouter();
    const calls = [];
    router.post('/p', () => calls.push('post'));
    router.put('/p', () => calls.push('put'));
    router.patch('/p', () => calls.push('patch'));
    router.delete('/p', () => calls.push('delete'));
    router.dispatch(makeReq('POST', '/p'), {});
    router.dispatch(makeReq('PUT', '/p'), {});
    router.dispatch(makeReq('PATCH', '/p'), {});
    router.dispatch(makeReq('DELETE', '/p'), {});
    expect(calls).toEqual(['post', 'put', 'patch', 'delete']);
  });

  it('extracts named params from route pattern', () => {
    const router = createRouter();
    let capturedReq;
    router.get('/api/albums/:id', (req) => { capturedReq = req; });
    router.dispatch(makeReq('GET', '/api/albums/42'), {});
    expect(capturedReq.params).toEqual({ id: '42' });
  });

  it('decodes URL-encoded param values', () => {
    const router = createRouter();
    let capturedReq;
    router.get('/api/albums/:id', (req) => { capturedReq = req; });
    router.dispatch(makeReq('GET', '/api/albums/hello%20world'), {});
    expect(capturedReq.params.id).toBe('hello world');
  });

  it('does not match routes with different path lengths', () => {
    const router = createRouter();
    let called = false;
    router.get('/api/albums', () => { called = true; });
    router.dispatch(makeReq('GET', '/api/albums/extra'), {});
    expect(called).toBe(false);
  });

  it('parses query string into req.query', () => {
    const router = createRouter();
    let capturedReq;
    router.get('/api/albums', (req) => { capturedReq = req; });
    router.dispatch(makeReq('GET', '/api/albums?foo=bar&baz=1'), {});
    expect(capturedReq.query).toEqual({ foo: 'bar', baz: '1' });
  });

  it('matches first registered route when multiple patterns match', () => {
    const router = createRouter();
    const calls = [];
    router.get('/api/albums', () => calls.push('first'));
    router.get('/api/albums', () => calls.push('second'));
    router.dispatch(makeReq('GET', '/api/albums'), {});
    expect(calls).toEqual(['first']);
  });

  it('does not match when a literal segment differs', () => {
    const router = createRouter();
    let called = false;
    router.get('/api/photos', () => { called = true; });
    router.dispatch(makeReq('GET', '/api/albums'), {});
    expect(called).toBe(false);
  });
});
