import { describe, expect, it } from 'vitest';
import {
  buildStorefrontCorsHeaders,
  isOriginAllowedForStore,
} from '@/lib/security/cors';
import { hashSessionId } from '@/lib/security/hash';
import { checkRateLimit } from '@/lib/security/rate-limit';

describe('security helpers', () => {
  it('allows matching store domain and subdomains while rejecting foreign origins', () => {
    expect(isOriginAllowedForStore('https://anadolubutik.com', 'anadolubutik.com')).toBe(true);
    expect(isOriginAllowedForStore('https://shop.anadolubutik.com', 'anadolubutik.com')).toBe(
      true,
    );
    expect(isOriginAllowedForStore('https://evil-site.com', 'anadolubutik.com')).toBe(false);

    const allowedHeaders = buildStorefrontCorsHeaders(
      'https://anadolubutik.com',
      'anadolubutik.com',
    );
    expect(allowedHeaders['Access-Control-Allow-Origin']).toBe('https://anadolubutik.com');

    const deniedHeaders = buildStorefrontCorsHeaders(
      'https://evil-site.com',
      'anadolubutik.com',
    );
    expect(deniedHeaders['Access-Control-Allow-Origin']).toBeUndefined();
  });

  it('hashes session IDs deterministically without exposing the raw value', () => {
    const raw = 'visitor-session-abc123';
    const hash1 = hashSessionId(raw, 'store-1');
    const hash2 = hashSessionId(raw, 'store-1');
    const otherStoreHash = hashSessionId(raw, 'store-2');

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(otherStoreHash);
    expect(hash1).not.toContain(raw);
    expect(hash1).toHaveLength(64);
  });

  it('enforces rate limit after reaching threshold', () => {
    const key = `test-key-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 10_000);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });
});
