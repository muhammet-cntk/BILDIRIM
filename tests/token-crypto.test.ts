import { randomBytes } from 'crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  decryptToken,
  encryptToken,
  isTokenEncryptionConfigured,
  loadTokenEncryptionKeyRing,
  needsTokenRotation,
  parseExact32ByteKey,
  rotateEncryptedToken,
} from '@/lib/security/token-crypto';

const ORIGINAL_ENV = { ...process.env };
const CTX = {
  storeId: '550e8400-e29b-41d4-a716-446655440000',
  provider: 'ikas',
};

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('AES-256-GCM token encryption, AAD binding, and fail-closed key rotation', () => {
  it('validates exact 32-byte keys in hex and base64 and rejects invalid lengths', () => {
    const hexKey = randomBytes(32).toString('hex');
    const base64Key = randomBytes(32).toString('base64');

    expect(parseExact32ByteKey(hexKey)?.length).toBe(32);
    expect(parseExact32ByteKey(base64Key)?.length).toBe(32);

    expect(parseExact32ByteKey(randomBytes(31).toString('hex'))).toBeNull();
    expect(parseExact32ByteKey(randomBytes(33).toString('hex'))).toBeNull();
    expect(parseExact32ByteKey(randomBytes(31).toString('base64'))).toBeNull();
    expect(parseExact32ByteKey('your-64-char-hex-or-32-byte-base64-key')).toBeNull();
    expect(parseExact32ByteKey('')).toBeNull();
  });

  it('fails closed when key, version, or previous key configuration is invalid', () => {
    delete process.env.TOKEN_ENCRYPTION_KEY;
    expect(isTokenEncryptionConfigured()).toBe(false);
    expect(() => encryptToken('secret-access-token', CTX)).toThrow();

    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
    process.env.TOKEN_ENCRYPTION_KEY_VERSION = 'abc';
    expect(isTokenEncryptionConfigured()).toBe(false);

    process.env.TOKEN_ENCRYPTION_KEY_VERSION = '0';
    expect(isTokenEncryptionConfigured()).toBe(false);

    // Invalid previous key must fail closed instead of silently ignoring
    process.env.TOKEN_ENCRYPTION_KEY_VERSION = '2';
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS = 'invalid-short-key';
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION = '1';
    expect(isTokenEncryptionConfigured()).toBe(false);

    // Previous key without version or with same version must fail closed
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS = randomBytes(32).toString('hex');
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION = '2';
    expect(isTokenEncryptionConfigured()).toBe(false);
  });

  it('encrypts with per-record unique nonce/tag, detects tampering, and binds ciphertext to storeId+provider via AAD', () => {
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
    process.env.TOKEN_ENCRYPTION_KEY_VERSION = '1';

    expect(isTokenEncryptionConfigured()).toBe(true);

    const record1 = encryptToken('ikas_access_token_123', CTX);
    const record2 = encryptToken('ikas_access_token_123', CTX);

    expect(record1.keyVersion).toBe(1);
    expect(record1.envelope.startsWith('v1:')).toBe(true);
    expect(record1.ivBase64).not.toBe(record2.ivBase64);
    expect(record1.ciphertextBase64).not.toBe(record2.ciphertextBase64);
    expect(Buffer.from(record1.ivBase64, 'base64')).toHaveLength(12);
    expect(Buffer.from(record1.authTagBase64, 'base64')).toHaveLength(16);

    expect(decryptToken(record1.envelope, CTX)).toBe('ikas_access_token_123');

    // Copying ciphertext to another store or provider must fail AAD verification
    expect(() =>
      decryptToken(record1.envelope, {
        storeId: '660e8400-e29b-41d4-a716-446655440000',
        provider: 'ikas',
      }),
    ).toThrow();
    expect(() =>
      decryptToken(record1.envelope, {
        storeId: CTX.storeId,
        provider: 'shopify',
      }),
    ).toThrow();

    // Tamper with ciphertext
    const parts = record1.envelope.split(':');
    const tamperedCipher = Buffer.from(parts[3], 'base64');
    tamperedCipher[0] ^= 0xff;
    const tamperedEnvelope = `${parts[0]}:${parts[1]}:${parts[2]}:${tamperedCipher.toString('base64')}`;
    expect(() => decryptToken(tamperedEnvelope, CTX)).toThrow();
  });

  it('supports reading with previous key and rotating to current key', () => {
    const keyV1 = randomBytes(32).toString('hex');
    const keyV2 = randomBytes(32).toString('base64');

    // Encrypt under v1
    process.env.TOKEN_ENCRYPTION_KEY = keyV1;
    process.env.TOKEN_ENCRYPTION_KEY_VERSION = '1';
    const encryptedV1 = encryptToken('ikas_token_to_rotate', CTX);

    // Rotate key ring: v2 current, v1 previous
    process.env.TOKEN_ENCRYPTION_KEY = keyV2;
    process.env.TOKEN_ENCRYPTION_KEY_VERSION = '2';
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS = keyV1;
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION = '1';

    const ring = loadTokenEncryptionKeyRing();
    expect(ring).not.toBeNull();
    expect(decryptToken(encryptedV1.envelope, CTX, ring)).toBe('ikas_token_to_rotate');
    expect(needsTokenRotation(encryptedV1.envelope, ring)).toBe(true);

    const rotated = rotateEncryptedToken(encryptedV1.envelope, CTX, ring);
    expect(rotated.keyVersion).toBe(2);
    expect(rotated.envelope.startsWith('v2:')).toBe(true);
    expect(needsTokenRotation(rotated.envelope, ring)).toBe(false);

    // Verify rotated token decrypts even after v1 is removed
    delete process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS;
    delete process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION;
    expect(decryptToken(rotated.envelope, CTX)).toBe('ikas_token_to_rotate');
    expect(() => decryptToken(encryptedV1.envelope, CTX)).toThrow();
  });
});
