import { describe, it, expect } from 'vitest';
import { env } from '../config/env.js';
import { isValidInternalToken } from '../auth/internalToken.js';

describe('isValidInternalToken', () => {
  it('accepts only the exact configured token', () => {
    expect(isValidInternalToken(env.INTERNAL_API_TOKEN)).toBe(true);
    expect(isValidInternalToken(`${env.INTERNAL_API_TOKEN}x`)).toBe(false);
    expect(isValidInternalToken(env.INTERNAL_API_TOKEN.slice(0, -1))).toBe(false);
    expect(isValidInternalToken('wrong')).toBe(false);
  });

  it('rejects missing, empty and repeated headers', () => {
    expect(isValidInternalToken(undefined)).toBe(false);
    expect(isValidInternalToken('')).toBe(false);
    expect(isValidInternalToken([env.INTERNAL_API_TOKEN, env.INTERNAL_API_TOKEN])).toBe(false);
  });

  it('does not throw on non-ASCII input', () => {
    expect(isValidInternalToken('tökené'.repeat(8))).toBe(false);
  });
});
