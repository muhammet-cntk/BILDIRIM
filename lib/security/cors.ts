import { getAppBaseUrl } from '@/lib/env';
import { normalizeDomain } from '@/lib/validation/store';

export function isOriginAllowedForStore(
  originHeader: string | null,
  storeDomain: string,
): boolean {
  if (!originHeader) {
    return true;
  }

  try {
    const originHost = new URL(originHeader).hostname.toLowerCase();
    const normalizedStore = normalizeDomain(storeDomain);
    const appHost = new URL(getAppBaseUrl()).hostname.toLowerCase();

    if (originHost === appHost) {
      return true;
    }

    if (originHost === normalizedStore || originHost.endsWith(`.${normalizedStore}`)) {
      return true;
    }

    if (
      process.env.NODE_ENV !== 'production' &&
      (originHost === 'localhost' || originHost === '127.0.0.1')
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function buildStorefrontCorsHeaders(
  originHeader: string | null,
  storeDomain: string,
): Record<string, string> {
  if (!originHeader || !isOriginAllowedForStore(originHeader, storeDomain)) {
    return {
      Vary: 'Origin',
    };
  }

  return {
    'Access-Control-Allow-Origin': originHeader,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '3600',
    Vary: 'Origin',
  };
}
