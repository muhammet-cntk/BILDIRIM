import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;
const REQUIRED_KEY_BYTES = 32;

export interface EncryptionKeyRing {
  currentVersion: number;
  keys: Map<number, Buffer>;
}

export interface TokenBindingContext {
  storeId: string;
  provider: string;
}

export interface EncryptedTokenRecord {
  envelope: string;
  keyVersion: number;
  ivBase64: string;
  authTagBase64: string;
  ciphertextBase64: string;
}

function buildAad(context: TokenBindingContext): Buffer {
  const storeId = context.storeId.trim();
  const provider = context.provider.trim();
  if (!storeId || !provider) {
    throw new Error('Token şifreleme bağlamı (storeId ve provider) zorunludur.');
  }
  return Buffer.from(`${storeId}:${provider}`, 'utf8');
}

/**
 * Decodes a 32-byte key from either 64-character hex or canonical base64 encoding.
 * Returns null if missing, placeholder, or not exact 32 bytes.
 */
export function parseExact32ByteKey(rawKey?: string | null): Buffer | null {
  if (!rawKey) return null;
  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.includes('your-') || trimmed.includes('placeholder')) {
    return null;
  }

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    const buf = Buffer.from(trimmed, 'hex');
    return buf.length === REQUIRED_KEY_BYTES ? buf : null;
  }

  try {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === REQUIRED_KEY_BYTES && buf.toString('base64') === trimmed) {
      return buf;
    }
  } catch {
    return null;
  }

  return null;
}

function parseStrictPositiveVersion(rawVersion: string): number | null {
  const trimmed = rawVersion.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Fail-closed key ring loader:
 * - TOKEN_ENCRYPTION_KEY must decode to exact 32 bytes.
 * - TOKEN_ENCRYPTION_KEY_VERSION (if set) must be a positive integer.
 * - TOKEN_ENCRYPTION_KEY_PREVIOUS (if set) must decode to exact 32 bytes AND have a valid, distinct TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION.
 * Any misconfiguration returns null so encryption/connection stays disabled.
 */
export function loadTokenEncryptionKeyRing(): EncryptionKeyRing | null {
  const currentKey = parseExact32ByteKey(process.env.TOKEN_ENCRYPTION_KEY);
  if (!currentKey) {
    return null;
  }

  const rawCurrentVer = process.env.TOKEN_ENCRYPTION_KEY_VERSION;
  const currentVersion =
    rawCurrentVer === undefined || rawCurrentVer.trim() === ''
      ? 1
      : parseStrictPositiveVersion(rawCurrentVer);

  if (currentVersion === null) {
    return null;
  }

  const keys = new Map<number, Buffer>([[currentVersion, currentKey]]);

  const rawPrevKey = process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS;
  const rawPrevVer = process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS_VERSION;
  const hasPrevKey = rawPrevKey !== undefined && rawPrevKey.trim() !== '';
  const hasPrevVer = rawPrevVer !== undefined && rawPrevVer.trim() !== '';

  if (hasPrevKey || hasPrevVer) {
    if (!hasPrevKey || !hasPrevVer) {
      return null;
    }
    const previousKey = parseExact32ByteKey(rawPrevKey);
    const prevVersion = parseStrictPositiveVersion(rawPrevVer);
    if (!previousKey || prevVersion === null || prevVersion === currentVersion) {
      return null;
    }
    keys.set(prevVersion, previousKey);
  }

  return { currentVersion, keys };
}

export function isTokenEncryptionConfigured(): boolean {
  return loadTokenEncryptionKeyRing() !== null;
}

/**
 * Encrypts a plaintext token with AES-256-GCM using a fresh 12-byte nonce per record
 * and binds the ciphertext to (storeId, provider) via AAD.
 * Format: v<version>:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export function encryptToken(
  plaintext: string,
  context: TokenBindingContext,
  ring: EncryptionKeyRing | null = loadTokenEncryptionKeyRing(),
): EncryptedTokenRecord {
  if (!ring) {
    throw new Error(
      'TOKEN_ENCRYPTION_KEY yapılandırması eksik veya geçersiz. Düz metin token kaydedilemez.',
    );
  }
  if (!plaintext) {
    throw new Error('Şifrelenecek token boş olamaz.');
  }

  const key = ring.keys.get(ring.currentVersion);
  if (!key || key.length !== REQUIRED_KEY_BYTES) {
    throw new Error('Geçerli şifreleme anahtarı 32 byte değil.');
  }

  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  cipher.setAAD(buildAad(context));

  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const ivBase64 = iv.toString('base64');
  const authTagBase64 = authTag.toString('base64');
  const ciphertextBase64 = ciphertext.toString('base64');

  return {
    envelope: `v${ring.currentVersion}:${ivBase64}:${authTagBase64}:${ciphertextBase64}`,
    keyVersion: ring.currentVersion,
    ivBase64,
    authTagBase64,
    ciphertextBase64,
  };
}

export function parseEncryptedEnvelope(envelope: string): {
  keyVersion: number;
  iv: Buffer;
  authTag: Buffer;
  ciphertext: Buffer;
} {
  const parts = envelope.split(':');
  if (parts.length !== 4 || !parts[0].startsWith('v')) {
    throw new Error('Geçersiz şifreli token zarfı biçimi.');
  }

  const keyVersion = parseStrictPositiveVersion(parts[0].slice(1));
  if (keyVersion === null) {
    throw new Error('Geçersiz şifreleme anahtar sürümü.');
  }

  const iv = Buffer.from(parts[1], 'base64');
  const authTag = Buffer.from(parts[2], 'base64');
  const ciphertext = Buffer.from(parts[3], 'base64');

  if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('Geçersiz nonce veya doğrulama etiketi uzunluğu.');
  }

  return { keyVersion, iv, authTag, ciphertext };
}

export function decryptToken(
  envelope: string,
  context: TokenBindingContext,
  ring: EncryptionKeyRing | null = loadTokenEncryptionKeyRing(),
): string {
  if (!ring) {
    throw new Error('TOKEN_ENCRYPTION_KEY yapılandırması eksik veya geçersiz.');
  }

  const { keyVersion, iv, authTag, ciphertext } = parseEncryptedEnvelope(envelope);
  const key = ring.keys.get(keyVersion);
  if (!key || key.length !== REQUIRED_KEY_BYTES) {
    throw new Error(`Şifre çözme için v${keyVersion} anahtarı bulunamadı.`);
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAAD(buildAad(context));
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

export function needsTokenRotation(
  envelope: string,
  ring: EncryptionKeyRing | null = loadTokenEncryptionKeyRing(),
): boolean {
  if (!ring) return false;
  const { keyVersion } = parseEncryptedEnvelope(envelope);
  return keyVersion !== ring.currentVersion;
}

export function rotateEncryptedToken(
  envelope: string,
  context: TokenBindingContext,
  ring: EncryptionKeyRing | null = loadTokenEncryptionKeyRing(),
): EncryptedTokenRecord {
  const plaintext = decryptToken(envelope, context, ring);
  return encryptToken(plaintext, context, ring);
}
