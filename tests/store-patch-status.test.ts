import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveIntegrationPatchState } from '@/lib/integrations/status';

const ORIGINAL_ENV = { ...process.env };

const mockUserUpdate = vi.fn();
const mockAdminUpdate = vi.fn();
const mockSingle = vi.fn();
const mockRequireStoreOwnership = vi.fn();

vi.mock('@/lib/auth', () => ({
  requireStoreOwnership: (...args: unknown[]) => mockRequireStoreOwnership(...args),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    from: () => ({
      update: mockAdminUpdate,
    }),
  }),
}));

function buildUpdateChain(updateSpy: ReturnType<typeof vi.fn>) {
  const select = vi.fn().mockReturnValue({ single: mockSingle });
  const eq2 = vi.fn().mockReturnValue({ select });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  updateSpy.mockReturnValue({ eq: eq1 });
}

describe('store integration status recalculation & PATCH regression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...ORIGINAL_ENV };

    mockSingle.mockResolvedValue({
      data: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        integration_provider: 'ikas',
        integration_status: 'not_connected',
      },
      error: null,
    });

    buildUpdateChain(mockUserUpdate);
    buildUpdateChain(mockAdminUpdate);
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('resets old connected status to not_connected when switching to unconfigured ikas without integration_status', () => {
    const resolved = resolveIntegrationPatchState({
      currentProvider: 'custom',
      currentStatus: 'connected',
      requestedProvider: 'ikas',
      requestedStatus: undefined,
    });

    expect(resolved).toEqual({
      integration_provider: 'ikas',
      integration_status: 'not_connected',
    });
  });

  it('never trusts client sending integration_status=connected for unconfigured ikas', () => {
    const resolved = resolveIntegrationPatchState({
      currentProvider: 'none',
      currentStatus: 'not_connected',
      requestedProvider: 'ikas',
      requestedStatus: 'connected',
    });

    expect(resolved).toEqual({
      integration_provider: 'ikas',
      integration_status: 'not_connected',
    });
  });

  it('PATCH fails closed with 503 when integration fields change without SUPABASE_SERVICE_ROLE_KEY, while allowing normal store updates', async () => {
    const storeId = '550e8400-e29b-41d4-a716-446655440000';
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    mockRequireStoreOwnership.mockResolvedValue({
      ok: true,
      context: {
        userId: 'user-1',
        email: 'owner@example.com',
        supabase: {
          from: () => ({
            update: mockUserUpdate,
          }),
        },
      },
      store: {
        id: storeId,
        owner_id: 'user-1',
        name: 'Test Mağaza',
        domain: 'testmagaza.com',
        timezone: 'Europe/Istanbul',
        currency: 'TRY',
        integration_provider: 'none',
        integration_status: 'not_connected',
        created_at: '2026-12-23T00:00:00.000Z',
        updated_at: '2026-12-23T00:00:00.000Z',
      },
    });

    const { PATCH } = await import('@/app/api/stores/[storeId]/route');

    const blockedRes = await PATCH(
      new Request(`http://localhost:3000/api/stores/${storeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integration_provider: 'demo' }),
      }),
      { params: Promise.resolve({ storeId }) },
    );
    expect(blockedRes.status).toBe(503);
    expect(mockUserUpdate).not.toHaveBeenCalled();

    const normalRes = await PATCH(
      new Request(`http://localhost:3000/api/stores/${storeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Güncel Mağaza' }),
      }),
      { params: Promise.resolve({ storeId }) },
    );
    expect(normalRes.status).toBe(200);
    expect(mockUserUpdate).toHaveBeenCalledWith({ name: 'Güncel Mağaza' });
  });

  it('PATCH uses service_role and forces integration_status=not_connected when switching to ikas without status', async () => {
    const storeId = '550e8400-e29b-41d4-a716-446655440000';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

    mockRequireStoreOwnership.mockResolvedValue({
      ok: true,
      context: {
        userId: 'user-1',
        email: 'owner@example.com',
        supabase: {
          from: () => ({
            update: mockUserUpdate,
          }),
        },
      },
      store: {
        id: storeId,
        owner_id: 'user-1',
        name: 'Test Mağaza',
        domain: 'testmagaza.com',
        timezone: 'Europe/Istanbul',
        currency: 'TRY',
        integration_provider: 'shopify',
        integration_status: 'connected',
        created_at: '2026-12-23T00:00:00.000Z',
        updated_at: '2026-12-23T00:00:00.000Z',
      },
    });

    const { PATCH } = await import('@/app/api/stores/[storeId]/route');
    const request = new Request(`http://localhost:3000/api/stores/${storeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ integration_provider: 'ikas' }),
    });

    const response = await PATCH(request, { params: Promise.resolve({ storeId }) });
    expect(response.status).toBe(200);
    expect(mockAdminUpdate).toHaveBeenCalledWith({
      integration_provider: 'ikas',
      integration_status: 'not_connected',
    });
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it('DELETE /api/stores/[storeId] deletes owned store and rejects invalid storeId', async () => {
    const storeId = '550e8400-e29b-41d4-a716-446655440000';
    const mockDeleteEq2 = vi.fn().mockResolvedValue({ error: null });
    const mockDeleteEq1 = vi.fn().mockReturnValue({ eq: mockDeleteEq2 });
    const mockDelete = vi.fn().mockReturnValue({ eq: mockDeleteEq1 });

    mockRequireStoreOwnership.mockResolvedValue({
      ok: true,
      context: {
        userId: 'user-1',
        email: 'owner@example.com',
        supabase: {
          from: () => ({
            delete: mockDelete,
          }),
        },
      },
      store: { id: storeId },
    });

    const { DELETE } = await import('@/app/api/stores/[storeId]/route');

    const badRes = await DELETE(
      new Request('http://localhost:3000/api/stores/not-a-uuid', { method: 'DELETE' }),
      { params: Promise.resolve({ storeId: 'not-a-uuid' }) },
    );
    expect(badRes.status).toBe(400);

    const okRes = await DELETE(
      new Request(`http://localhost:3000/api/stores/${storeId}`, { method: 'DELETE' }),
      { params: Promise.resolve({ storeId }) },
    );
    expect(okRes.status).toBe(200);
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockDeleteEq1).toHaveBeenCalledWith('id', storeId);
    expect(mockDeleteEq2).toHaveBeenCalledWith('owner_id', 'user-1');
  });
});
