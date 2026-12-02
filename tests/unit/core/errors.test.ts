import { describe, expect, it } from 'vitest';
import { PixfectError, type PixfectErrorCode } from '../../../src/core/errors';

describe('PixfectError', () => {
  const codes: PixfectErrorCode[] = [
    'unsupported',
    'animated',
    'too-large',
    'corrupt',
    'invalid-parameter',
    'invalid-palette',
  ];

  it.each(codes)('carries code %s and a user-presentable message', (code) => {
    const err = new PixfectError(code);
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe(code);
    expect(err.message.length).toBeGreaterThan(5);
    expect(err.message).toBe(err.message.toUpperCase());
  });

  it('accepts a custom detail message', () => {
    const err = new PixfectError('invalid-parameter', 'MAX COLORS MUST BE 2-256');
    expect(err.message).toBe('MAX COLORS MUST BE 2-256');
  });

  it('is recognised by isPixfectError', async () => {
    const { isPixfectError } = await import('../../../src/core/errors');
    expect(isPixfectError(new PixfectError('corrupt'))).toBe(true);
    expect(isPixfectError(new Error('x'))).toBe(false);
  });
});
