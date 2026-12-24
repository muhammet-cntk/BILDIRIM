import { createHmac } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebhookScope } from '@ikas/admin-api-client';

const ORIGINAL_ENV = { ...process.env };
const STORE_ID = '550e8400-e29b-41d4-a716-446655440000';
const MERCHANT_ID = 'ikas-merchant-123';
const AUTH_APP_ID = 'ikas-auth-app-1';
const CLIENT_SECRET = 'ikas-webhook-test-secret';

const mockMaybeSingle = vi.fn();
const mockUpsert = vi.fn();
const mockRpc = vi.fn();

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => {
      if (table === 'store_integrations') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: mockMaybeSingle,
              }),
            }),
          }),
        };
      }
      if (table === 'store_events') {
        return {
          upsert: mockUpsert,
        };
      }
      return {};
    },
    rpc: (...args: unknown[]) => mockRpc(...args),
  }),
}));

function signData(rawData: string, secret = CLIENT_SECRET): string {
  return createHmac('sha256', secret).update(rawData, 'utf8').digest('hex');
}

function buildEnvelope(scope: string, innerData: unknown, overrides?: Partial<Record<string, string>>) {
  const dataStr = typeof innerData === 'string' ? innerData : JSON.stringify(innerData);
  return {
    id: 'wh-evt-1',
    createdAt: '2026-12-23T12:00:00.000Z',
    scope,
    merchantId: MERCHANT_ID,
    data: dataStr,
    signature: signData(dataStr),
    authorizedAppId: AUTH_APP_ID,
    ...overrides,
  };
}

describe('ikas webhook endpoint (/api/webhooks/ikas)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.IKAS_CLIENT_SECRET = CLIENT_SECRET;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'int-1',
        store_id: STORE_ID,
        authorized_app_id: AUTH_APP_ID,
        status: 'connected',
      },
      error: null,
    });
    mockUpsert.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('rejects invalid signature with 401 and performs no DB lookup or write', async () => {
    const { POST } = await import('@/app/api/webhooks/ikas/route');
    const body = buildEnvelope(
      WebhookScope.ORDER_CREATED,
      { id: 'ord-1' },
      { signature: '0'.repeat(64) },
    );

    const res = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(res.status).toBe(401);
    expect(mockMaybeSingle).not.toHaveBeenCalled();
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('rejects malformed envelope or invalid inner JSON payload with 400', async () => {
    const { POST } = await import('@/app/api/webhooks/ikas/route');

    const badEnvelopeRes = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'only-id' }),
      }),
    );
    expect(badEnvelopeRes.status).toBe(400);

    const badInnerJson = buildEnvelope(WebhookScope.ORDER_CREATED, '{not-valid-json');
    const badInnerRes = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(badInnerJson),
      }),
    );
    expect(badInnerRes.status).toBe(400);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('fails closed with 404 when merchantId is unknown', async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

    const { POST } = await import('@/app/api/webhooks/ikas/route');
    const body = buildEnvelope(WebhookScope.ORDER_CREATED, { id: 'ord-1' });

    const res = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(res.status).toBe(404);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('fails closed with 403 when authorizedAppId mismatches', async () => {
    const { POST } = await import('@/app/api/webhooks/ikas/route');
    const body = buildEnvelope(
      WebhookScope.ORDER_CREATED,
      { id: 'ord-1' },
      { authorizedAppId: 'different-app-id' },
    );

    const res = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(res.status).toBe(403);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('masks PII, stores minimal payload, and uses idempotent upsert on store/order/created', async () => {
    const { POST } = await import('@/app/api/webhooks/ikas/route');
    const orderData = {
      id: 'ord-99',
      orderedAt: '2026-12-23T12:00:00.000Z',
      totalFinalPrice: 1490,
      currencySymbol: '₺',
      customer: {
        firstName: 'Ayşe',
        lastName: 'Kaya',
        email: 'ayse@example.com',
        phone: '+905551112233',
      },
      shippingAddress: {
        city: { name: 'İstanbul' },
        addressLine1: 'Gizli Adres 123',
      },
      orderLineItems: [
        {
          variant: { name: 'Keten Gömlek' },
        },
      ],
    };

    const body = buildEnvelope(WebhookScope.ORDER_CREATED, orderData);
    const res = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(res.status).toBe(200);
    expect(mockUpsert).toHaveBeenCalledTimes(1);

    const [insertedRow, upsertOptions] = mockUpsert.mock.calls[0];
    expect(insertedRow).toEqual({
      store_id: STORE_ID,
      provider_event_id: 'wh-evt-1',
      event_type: 'order_completed',
      source: 'provider',
      verified: true,
      occurred_at: '2026-12-23T12:00:00.000Z',
      payload: {
        customerName: 'Ayşe K.',
        city: 'İstanbul',
        productTitle: 'Keten Gömlek',
        priceText: '1490 ₺',
      },
    });
    expect(JSON.stringify(insertedRow.payload)).not.toContain('ayse@example.com');
    expect(JSON.stringify(insertedRow.payload)).not.toContain('Gizli Adres');
    expect(upsertOptions).toEqual({
      onConflict: 'store_id,provider_event_id',
      ignoreDuplicates: true,
    });
  });

  it('disconnects integration and clears encrypted tokens on store/app/deleted', async () => {
    const { POST } = await import('@/app/api/webhooks/ikas/route');
    const body = buildEnvelope(WebhookScope.APP_DELETED, {
      deletedAt: '2026-12-23T12:05:00.000Z',
    });

    const res = await POST(
      new Request('https://app.example.com/api/webhooks/ikas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('disconnect_store_integration_tx', {
      p_store_id: STORE_ID,
      p_provider: 'ikas',
    });
  });
});
