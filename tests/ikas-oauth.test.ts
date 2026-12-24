import { createHmac, randomBytes } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APIResult, BaseGraphQLAPIClient, OAuthAPI } from '@ikas/admin-api-client';
import { decryptToken } from '@/lib/security/token-crypto';
import { verifyIkasDashboardLaunchSignature } from '@/lib/integrations/ikas/oauth';

const ORIGINAL_ENV = { ...process.env };
const STORE_ID = '550e8400-e29b-41d4-a716-446655440000';
const USER_ID = 'user-owner-1';

const mockGetAuthenticatedContext = vi.fn();
const mockRequireStoreOwnership = vi.fn();
const mockAdminInsert = vi.fn();
const mockAdminRpc = vi.fn();

vi.mock('@/lib/auth', () => ({
  getAuthenticatedContext: () => mockGetAuthenticatedContext(),
  requireStoreOwnership: (...args: unknown[]) => mockRequireStoreOwnership(...args),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    from: () => ({
      insert: mockAdminInsert,
    }),
    rpc: (...args: unknown[]) => mockAdminRpc(...args),
  }),
}));

function configureValidEnv() {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('hex');
  process.env.TOKEN_ENCRYPTION_KEY_VERSION = '1';
  process.env.IKAS_CLIENT_ID = 'ikas-client-id-test';
  process.env.IKAS_CLIENT_SECRET = 'ikas-client-secret-test';
  process.env.IKAS_REDIRECT_URI = 'https://app.example.com/api/integrations/ikas/callback';
  process.env.APP_BASE_URL = 'https://app.example.com';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
}

describe('ikas OAuth authorize & callback routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configureValidEnv();

    mockGetAuthenticatedContext.mockResolvedValue({
      ok: true,
      context: { userId: USER_ID, email: 'owner@example.com' },
    });

    mockRequireStoreOwnership.mockResolvedValue({
      ok: true,
      context: { userId: USER_ID, email: 'owner@example.com' },
      store: {
        id: STORE_ID,
        owner_id: USER_ID,
        name: 'Test Mağaza',
        domain: 'testmagaza.com',
      },
    });

    mockAdminInsert.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it('fails closed with 503 when encryption key is missing', async () => {
    delete process.env.TOKEN_ENCRYPTION_KEY;

    const { GET: connectGet } = await import('@/app/api/integrations/ikas/connect/route');
    const res1 = await connectGet(
      new Request(`https://app.example.com/api/integrations/ikas/connect?storeId=${STORE_ID}&storeName=magaza`),
    );
    expect(res1.status).toBe(503);

    const { GET: callbackGet } = await import('@/app/api/integrations/ikas/callback/route');
    const res2 = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=c1&state=s1&storeName=magaza'),
    );
    expect(res2.status).toBe(503);
  });

  it('/connect generates hashed state and uses trusted IKAS_REDIRECT_URI regardless of Host header', async () => {
    const { GET: connectGet } = await import('@/app/api/integrations/ikas/connect/route');
    const req = new Request(
      `https://evil-host.com/api/integrations/ikas/connect?storeId=${STORE_ID}&storeName=anadolubutik`,
      { headers: { host: 'evil-host.com' } },
    );

    const res = await connectGet(req);
    expect(res.status).toBe(302);

    const location = res.headers.get('location') ?? '';
    const redirectUrl = new URL(location);
    expect(redirectUrl.origin).toBe('https://anadolubutik.myikas.com');
    expect(redirectUrl.searchParams.get('redirect_uri')).toBe(
      'https://app.example.com/api/integrations/ikas/callback',
    );
    expect(redirectUrl.searchParams.get('scope')).toBe('read_orders read_products');
    expect(mockAdminInsert).toHaveBeenCalledTimes(1);
  });

  it('/callback rejects missing parameters, state replay, cross-user state, and storeName mismatch', async () => {
    const { GET: callbackGet } = await import('@/app/api/integrations/ikas/callback/route');

    const missingRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=c1'),
    );
    expect(missingRes.status).toBe(400);

    mockAdminRpc.mockResolvedValueOnce({ data: [], error: null });
    const replayRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=c1&state=used&storeName=magaza'),
    );
    expect(replayRes.status).toBe(403);

    mockAdminRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'st-1',
          store_id: STORE_ID,
          user_id: 'different-user',
          provider: 'ikas',
          store_domain_hint: 'magaza',
        },
      ],
      error: null,
    });
    const crossUserRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=c1&state=s1&storeName=magaza'),
    );
    expect(crossUserRes.status).toBe(403);

    mockAdminRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'st-2',
          store_id: STORE_ID,
          user_id: USER_ID,
          provider: 'ikas',
          store_domain_hint: 'expected-store',
        },
      ],
      error: null,
    });
    const mismatchRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=c1&state=s2&storeName=other-store'),
    );
    expect(mismatchRes.status).toBe(403);
  });

  it('/callback rejects malformed token responses via Zod and SDK token failures without saving', async () => {
    mockAdminRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'st-3',
          store_id: STORE_ID,
          user_id: USER_ID,
          provider: 'ikas',
          store_domain_hint: 'magaza',
        },
      ],
      error: null,
    });

    vi.spyOn(OAuthAPI, 'getTokenWithAuthorizationCode').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: {
        access_token: 'tok',
        refresh_token: '',
        token_type: 'Bearer',
        expires_in: -10,
        scope: 'read_orders',
      },
    });

    const { GET: callbackGet } = await import('@/app/api/integrations/ikas/callback/route');
    const res = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=bad&state=s3&storeName=magaza'),
    );

    expect(res.status).toBe(502);
    expect(mockAdminRpc).toHaveBeenCalledTimes(1);
  });

  it('/callback fails closed when getMerchant/getAuthorizedApp fails or storeName mismatches', async () => {
    const { GET: callbackGet } = await import('@/app/api/integrations/ikas/callback/route');

    // Case 1: getMerchant returns mismatched storeName
    mockAdminRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'st-4',
          store_id: STORE_ID,
          user_id: USER_ID,
          provider: 'ikas',
          store_domain_hint: 'magaza',
        },
      ],
      error: null,
    });

    vi.spyOn(OAuthAPI, 'getTokenWithAuthorizationCode').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: {
        access_token: 'ikas-access-secret',
        refresh_token: '',
        token_type: 'Bearer',
        expires_in: 14400,
        scope: 'read_orders',
      },
    });

    vi.spyOn(BaseGraphQLAPIClient.prototype, 'query').mockResolvedValueOnce(
      new APIResult({ data: { getMerchant: { id: 'merch-1', storeName: 'different-store' } } }),
    );
    vi.spyOn(BaseGraphQLAPIClient.prototype, 'query').mockResolvedValueOnce(
      new APIResult({ data: { getAuthorizedApp: { id: 'auth-app-1' } } }),
    );

    const mismatchRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=ok&state=s4&storeName=magaza'),
    );
    expect(mismatchRes.status).toBe(403);
    expect(mockAdminRpc).toHaveBeenCalledTimes(1);

    // Case 2: getAuthorizedApp returns GraphQL error
    mockAdminRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'st-5',
          store_id: STORE_ID,
          user_id: USER_ID,
          provider: 'ikas',
          store_domain_hint: 'magaza',
        },
      ],
      error: null,
    });

    vi.spyOn(OAuthAPI, 'getTokenWithAuthorizationCode').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: {
        access_token: 'ikas-access-secret',
        refresh_token: '',
        token_type: 'Bearer',
        expires_in: 14400,
        scope: 'read_orders',
      },
    });

    vi.spyOn(BaseGraphQLAPIClient.prototype, 'query').mockResolvedValueOnce(
      new APIResult({ data: { getMerchant: { id: 'merch-1', storeName: 'magaza' } } }),
    );
    vi.spyOn(BaseGraphQLAPIClient.prototype, 'query').mockResolvedValueOnce(
      new APIResult({ error: 'GraphQL unauthorized' }),
    );

    const errRes = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=ok&state=s5&storeName=magaza'),
    );
    expect(errRes.status).toBe(502);
    expect(mockAdminRpc).toHaveBeenCalledTimes(2);
  });

  it('/callback verifies merchantId (even when storeName is omitted) and authorizedAppId, encrypts tokens with AAD, and upserts atomically', async () => {
    mockAdminRpc
      .mockResolvedValueOnce({
        data: [
          {
            id: 'st-6',
            store_id: STORE_ID,
            user_id: USER_ID,
            provider: 'ikas',
            store_domain_hint: 'magaza',
          },
        ],
        error: null,
      })
      .mockResolvedValueOnce({ data: 'int-1', error: null });

    vi.spyOn(OAuthAPI, 'getTokenWithAuthorizationCode').mockResolvedValueOnce({
      ok: true,
      status: 200,
      data: {
        access_token: 'ikas-access-secret',
        refresh_token: '',
        token_type: 'Bearer',
        expires_in: 14400,
        scope: 'read_orders',
      },
    });

    vi.spyOn(BaseGraphQLAPIClient.prototype, 'query')
      .mockResolvedValueOnce(
        new APIResult({ data: { getMerchant: { id: 'merch-verified-99' } } }),
      )
      .mockResolvedValueOnce(
        new APIResult({ data: { getAuthorizedApp: { id: 'auth-app-verified-77' } } }),
      );

    const { GET: callbackGet } = await import('@/app/api/integrations/ikas/callback/route');
    const res = await callbackGet(
      new Request('https://app.example.com/api/integrations/ikas/callback?code=good&state=s6&storeName=magaza'),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(
      `https://app.example.com/dashboard/stores/${STORE_ID}?integration=connected`,
    );

    const upsertCall = mockAdminRpc.mock.calls[1];
    expect(upsertCall[0]).toBe('upsert_store_integration_tx');
    const rpcArgs = upsertCall[1] as Record<string, unknown>;
    expect(rpcArgs.p_external_merchant_id).toBe('merch-verified-99');
    expect(rpcArgs.p_authorized_app_id).toBe('auth-app-verified-77');
    expect(rpcArgs.p_external_store_name).toBe('magaza');
    expect(rpcArgs.p_refresh_token_encrypted).toBeNull();
    expect(
      decryptToken(rpcArgs.p_access_token_encrypted as string, {
        storeId: STORE_ID,
        provider: 'ikas',
      }),
    ).toBe('ikas-access-secret');
  });

  it('verifies AppBridge/Dashboard launch signature separately using official validateAuthSignature', () => {
    const appSecret = 'ikas-app-secret';
    const storeName = 'anadolubutik';
    const merchantId = 'merchant-123';
    const timestamp = String(Date.now());
    const signature = createHmac('sha256', appSecret)
      .update(`${storeName}${merchantId}${timestamp}`)
      .digest('hex');

    expect(
      verifyIkasDashboardLaunchSignature(
        {
          storeName,
          merchantId,
          timestamp,
          signature,
          authorizedAppId: 'app-1',
        },
        appSecret,
      ),
    ).toBe(true);

    expect(
      verifyIkasDashboardLaunchSignature(
        {
          storeName,
          merchantId,
          timestamp,
          signature: 'invalid-signature',
          authorizedAppId: 'app-1',
        },
        appSecret,
      ),
    ).toBe(false);
  });
});
