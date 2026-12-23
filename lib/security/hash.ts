import { createHash } from 'crypto';

/**
 * Produces a deterministic one-way SHA-256 hash of a storefront session identifier
 * so raw visitor session tokens are never persisted in the database.
 */
export function hashSessionId(rawSessionId: string, storeId: string): string {
  return createHash('sha256')
    .update(`${storeId}:${rawSessionId.trim()}`)
    .digest('hex');
}
