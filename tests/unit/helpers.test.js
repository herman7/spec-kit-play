import { describe, it, expect } from 'vitest';
import { EventEmitter } from 'node:events';
import { apiError, parseBody, validateName, validateDate } from '../../server/routes/helpers.js';

function makeReq(body) {
  const req = new EventEmitter();
  process.nextTick(() => {
    if (body) req.emit('data', body);
    req.emit('end');
  });
  return req;
}

describe('apiError', () => {
  it('creates error object with code, message, hint', () => {
    const err = apiError('NOT_FOUND', 'Not found.', 'Check id.');
    expect(err.code).toBe('NOT_FOUND');
    expect(err.message).toBe('Not found.');
    expect(err.hint).toBe('Check id.');
  });

  it('defaults status to 400', () => {
    expect(apiError('E', 'm', 'h').status).toBe(400);
  });

  it('accepts a custom status', () => {
    expect(apiError('E', 'm', 'h', 422).status).toBe(422);
  });

  it('status is not enumerable', () => {
    const err = apiError('E', 'm', 'h', 404);
    expect(Object.keys(err)).not.toContain('status');
  });
});

describe('parseBody', () => {
  it('resolves with parsed JSON', async () => {
    const body = await parseBody(makeReq(JSON.stringify({ name: 'Test' })));
    expect(body.name).toBe('Test');
  });

  it('resolves with empty object for empty body', async () => {
    const body = await parseBody(makeReq(''));
    expect(body).toEqual({});
  });

  it('rejects with apiError on invalid JSON', async () => {
    await expect(parseBody(makeReq('not-json'))).rejects.toMatchObject({ code: 'INVALID_JSON' });
  });
});

describe('validateName', () => {
  it('does not throw for a valid name', () => {
    expect(() => validateName('My Album')).not.toThrow();
  });

  it('throws on empty string', () => {
    expect(() => validateName('')).toThrow();
  });

  it('throws on null', () => {
    expect(() => validateName(null)).toThrow();
  });

  it('throws on whitespace-only string', () => {
    expect(() => validateName('   ')).toThrow();
  });

  it('throws when name exceeds 200 characters', () => {
    expect(() => validateName('x'.repeat(201))).toThrow();
  });

  it('accepts a name of exactly 200 characters', () => {
    expect(() => validateName('x'.repeat(200))).not.toThrow();
  });
});

describe('validateDate', () => {
  it('does not throw for valid YYYY-MM', () => {
    expect(() => validateDate('2025-07')).not.toThrow();
  });

  it('accepts boundary months 01 and 12', () => {
    expect(() => validateDate('2025-01')).not.toThrow();
    expect(() => validateDate('2025-12')).not.toThrow();
  });

  it('throws on month 13', () => {
    expect(() => validateDate('2025-13')).toThrow();
  });

  it('throws on empty string', () => {
    expect(() => validateDate('')).toThrow();
  });

  it('throws on null', () => {
    expect(() => validateDate(null)).toThrow();
  });

  it('throws on wrong format (YYYY-DD)', () => {
    expect(() => validateDate('2025-7')).toThrow();
  });
});
