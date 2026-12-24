import { createHash } from 'crypto';
import {
  APP_SCOPES,
  AuthConnectParams,
  BaseGraphQLAPIClient,
  OAuthAPI,
  validateAuthSignature,
} from '@ikas/admin-api-client';
import { z } from 'zod';
import { getAppBaseUrl } from '@/lib/env';
import { isTokenEncryptionConfigured } from '@/lib/security/token-crypto';

export const ikasTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().min(1).default('Bearer'),
  expires_in: z.number().finite().positive(),
  scope: z.string().optional(),
  refresh_token: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val : null)),
});

export type ValidatedIkasTokenResponse = z.infer<typeof ikasTokenResponseSchema>;

export const ikasMerchantSchema = z.object({
  id: z.string().min(1),
  storeName: z.string().min(1).nullable().optional(),
});

export const ikasAuthorizedAppSchema = z.object({
  id: z.string().min(1),
});

export interface IkasOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getIkasOAuthConfig(): IkasOAuthConfig | null {
  if (!isTokenEncryptionConfigured()) {
    return null;
  }

  const clientId = process.env.IKAS_CLIENT_ID?.trim();
  const clientSecret = process.env.IKAS_CLIENT_SECRET?.trim();

  if (
    !clientId ||
    !clientSecret ||
    clientId.includes('your-') ||
    clientSecret.includes('your-')
  ) {
    return null;
  }

  // Always derive redirect_uri from trusted server configuration, never from request Host headers.
  const configuredRedirect = process.env.IKAS_REDIRECT_URI?.trim();
  const redirectUri =
    configuredRedirect && !configuredRedirect.includes('your-')
      ? configuredRedirect
      : `${getAppBaseUrl().replace(/\/+$/, '')}/api/integrations/ikas/callback`;

  return {
    clientId,
    clientSecret,
    redirectUri,
  };
}

export function getIkasGraphApiUrl(): string {
  return (
    process.env.IKAS_GRAPH_API_URL?.trim() ||
    'https://api.myikas.com/api/v1/admin/graphql'
  );
}

export function isValidIkasStoreName(storeName: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(storeName);
}

export function hashOAuthState(rawState: string): string {
  return createHash('sha256').update(rawState, 'utf8').digest('hex');
}

export function buildIkasAuthorizeUrl(params: {
  storeName: string;
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const baseOAuthUrl = OAuthAPI.getOAuthUrl({ storeName: params.storeName });
  const url = new URL(`${baseOAuthUrl}/authorize`);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('scope', `${APP_SCOPES.READ_ORDERS} ${APP_SCOPES.READ_PRODUCTS}`);
  url.searchParams.set('state', params.state);
  url.searchParams.set('response_type', 'code');
  return url.toString();
}

export async function exchangeIkasAuthorizationCode(params: {
  code: string;
  storeName: string;
  config: IkasOAuthConfig;
}): Promise<
  | { ok: true; data: ValidatedIkasTokenResponse }
  | { ok: false; status: number }
> {
  const response = await OAuthAPI.getTokenWithAuthorizationCode(
    {
      code: params.code,
      client_id: params.config.clientId,
      client_secret: params.config.clientSecret,
      redirect_uri: params.config.redirectUri,
    },
    { storeName: params.storeName },
  );

  if (!response.ok || !response.data) {
    return { ok: false, status: 502 };
  }

  const parsed = ikasTokenResponseSchema.safeParse(response.data);
  if (!parsed.success) {
    return { ok: false, status: 502 };
  }

  return { ok: true, data: parsed.data };
}

const GET_MERCHANT_QUERY = `
  query GetMerchant {
    getMerchant {
      id
      storeName
    }
  }
`;

const GET_AUTHORIZED_APP_QUERY = `
  query GetAuthorizedApp {
    getAuthorizedApp {
      id
    }
  }
`;

export async function fetchAndVerifyIkasIdentity(params: {
  accessToken: string;
  expectedStoreName: string;
}): Promise<
  | {
      ok: true;
      merchantId: string;
      authorizedAppId: string;
      resolvedStoreName: string;
    }
  | { ok: false; status: 403 | 502; error: string }
> {
  const client = new BaseGraphQLAPIClient({
    accessToken: params.accessToken,
    graphApiUrl: getIkasGraphApiUrl(),
  });

  try {
    const [merchantRes, authorizedAppRes] = await Promise.all([
      client.query<{ getMerchant?: unknown }>({ query: GET_MERCHANT_QUERY }),
      client.query<{ getAuthorizedApp?: unknown }>({ query: GET_AUTHORIZED_APP_QUERY }),
    ]);

    if (!merchantRes.isSuccess || !merchantRes.data?.getMerchant) {
      return {
        ok: false,
        status: 502,
        error: 'ikas mağaza kimliği (getMerchant) doğrulanamadı.',
      };
    }

    const parsedMerchant = ikasMerchantSchema.safeParse(merchantRes.data.getMerchant);
    if (!parsedMerchant.success) {
      return {
        ok: false,
        status: 502,
        error: 'ikas mağaza yanıtı beklenen şemayla uyuşmuyor.',
      };
    }

    const returnedStoreName = parsedMerchant.data.storeName?.trim().toLowerCase();
    if (
      returnedStoreName &&
      returnedStoreName !== params.expectedStoreName.trim().toLowerCase()
    ) {
      return {
        ok: false,
        status: 403,
        error: 'ikas API mağaza adı OAuth state mağaza adıyla eşleşmiyor.',
      };
    }

    if (!authorizedAppRes.isSuccess || !authorizedAppRes.data?.getAuthorizedApp) {
      return {
        ok: false,
        status: 502,
        error: 'ikas yetkili uygulama kimliği (getAuthorizedApp) doğrulanamadı.',
      };
    }

    const parsedApp = ikasAuthorizedAppSchema.safeParse(
      authorizedAppRes.data.getAuthorizedApp,
    );
    if (!parsedApp.success) {
      return {
        ok: false,
        status: 502,
        error: 'ikas yetkili uygulama yanıtı beklenen şemayla uyuşmuyor.',
      };
    }

    return {
      ok: true,
      merchantId: parsedMerchant.data.id,
      authorizedAppId: parsedApp.data.id,
      resolvedStoreName: returnedStoreName ?? params.expectedStoreName,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'ikas mağaza doğrulama sorgusu sırasında hata oluştu.',
    };
  }
}

/**
 * Verifies ikas Dashboard / AppBridge launch parameters (AuthConnectParams)
 * using the official @ikas/admin-api-client helper.
 * Kept strictly separate from OAuth Authorization Code callback handling.
 */
export function verifyIkasDashboardLaunchSignature(
  params: AuthConnectParams,
  appSecret: string,
): boolean {
  return validateAuthSignature(params, appSecret);
}
