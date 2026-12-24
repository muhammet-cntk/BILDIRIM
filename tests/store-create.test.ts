import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ORIGINAL_ENV = { ...process.env };

const mockGetAuthenticatedContext = vi.fn();
const mockUserStoreInsert = vi.fn();
const mockAdminStoreInsert = vi.fn();
const mockStoreDelete = vi.fn();
const mockSettingsInsert = vi.fn();
const mockEventsInsert = vi.fn();

vi.mock('@/lib/auth', () => ({
  getAuthenticatedContext: () => mockGetAuthenticatedContext(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => {
      if (table === 'stores') {
        return {
          insert: mockAdminStoreInsert,
        };
      }
      return {};
    },
  }),
}));

describe('POST /api/stores regression tests', () => {
  const userId = 'user-owner-1';
  const storeId = '550e8400-e29b-41d4-a716-446655440000';

  let storeDeleteError: { message: string } | null = null;

  function makeInsertMock() {
    return (payload: Record<string, unknown>) => ({
      select: () => ({
        single: vi.fn().mockResolvedValue({
          data: {
            id: storeId,
            ...payload,
            created_at: '2026-12-23T00:00:00.000Z',
            updated_at: '2026-12-23T00:00:00.000Z',
          },
          error: null,
        }),
      }),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...ORIGINAL_ENV, SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key' };
    storeDeleteError = null;

    // Simulate protect_stores_integration_columns() SQL trigger on user JWT client:
    // client roles ('authenticated') can only insert 'none' or 'demo' providers.
    mockUserStoreInsert.mockImplementation((payload: Record<string, unknown>) => {
      const provider = payload.integration_provider;
      if (provider !== 'none' && provider !== 'demo') {
        return {
          select: () => ({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: {
                code: 'P0001',
                message:
                  'client roles can only insert stores with none/not_connected or demo integration state',
              },
            }),
          }),
        };
      }
      return makeInsertMock()(payload);
    });

    mockAdminStoreInsert.mockImplementation(makeInsertMock());

    mockStoreDelete.mockImplementation(() => ({
      eq: () => ({
        eq: vi.fn().mockImplementation(async () => ({ error: storeDeleteError })),
      }),
    }));

    mockSettingsInsert.mockResolvedValue({ error: null });
    mockEventsInsert.mockResolvedValue({ error: null });

    mockGetAuthenticatedContext.mockResolvedValue({
      ok: true,
      context: {
        userId,
        email: 'owner@example.com',
        supabase: {
          from: (table: string) => {
            if (table === 'stores') {
              return {
                insert: mockUserStoreInsert,
                delete: mockStoreDelete,
              };
            }
            if (table === 'notification_settings') {
              return { insert: mockSettingsInsert };
            }
            if (table === 'store_events') {
              return { insert: mockEventsInsert };
            }
            return {};
          },
        },
      },
    });
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('uses service_role client for ikas store creation (avoiding P0001 trigger) and forces integration_status=not_connected', async () => {
    const { POST } = await import('@/app/api/stores/route');
    const res = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'dev-muhammedyusuf',
          domain: 'dev-muhammedyusuf.myikas.com',
          integration_provider: 'ikas',
          integration_status: 'connected',
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(mockAdminStoreInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        owner_id: userId,
        name: 'dev-muhammedyusuf',
        domain: 'dev-muhammedyusuf.myikas.com',
        integration_provider: 'ikas',
        integration_status: 'not_connected',
      }),
    );
    expect(mockUserStoreInsert).not.toHaveBeenCalled();
    expect(mockStoreDelete).not.toHaveBeenCalled();
  });

  it('fails closed with 503 when creating an ikas store without SUPABASE_SERVICE_ROLE_KEY, while still allowing demo/none stores', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const { POST } = await import('@/app/api/stores/route');
    const blockedRes = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'dev-muhammedyusuf',
          domain: 'dev-muhammedyusuf.myikas.com',
          integration_provider: 'ikas',
          integration_status: 'not_connected',
        }),
      }),
    );
    expect(blockedRes.status).toBe(503);
    expect(mockAdminStoreInsert).not.toHaveBeenCalled();
    expect(mockUserStoreInsert).not.toHaveBeenCalled();

    const demoRes = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Demo Mağaza',
          domain: 'demomagaza.com',
          integration_provider: 'demo',
          integration_status: 'demo',
        }),
      }),
    );
    expect(demoRes.status).toBe(201);
    expect(mockUserStoreInsert).toHaveBeenCalledTimes(1);
  });

  it('cleans up created store when notification_settings insert fails', async () => {
    mockSettingsInsert.mockResolvedValueOnce({ error: { message: 'settings failed' } });

    const { POST } = await import('@/app/api/stores/route');
    const res = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Anadolu Butik',
          domain: 'anadolubutik.com',
        }),
      }),
    );

    expect(res.status).toBe(500);
    expect(mockStoreDelete).toHaveBeenCalledTimes(1);
  });

  it('cleans up created store when demo store_events insert fails', async () => {
    mockEventsInsert.mockResolvedValueOnce({ error: { message: 'events failed' } });

    const { POST } = await import('@/app/api/stores/route');
    const res = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Demo Mağaza',
          domain: 'demomagaza.com',
          integration_provider: 'demo',
          integration_status: 'demo',
        }),
      }),
    );

    expect(res.status).toBe(500);
    expect(mockStoreDelete).toHaveBeenCalledTimes(1);
  });

  it('still returns 500 failure when cleanup delete also fails', async () => {
    mockEventsInsert.mockResolvedValueOnce({ error: { message: 'events failed' } });
    storeDeleteError = { message: 'cleanup delete failed' };

    const { POST } = await import('@/app/api/stores/route');
    const res = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Demo Mağaza',
          domain: 'demomagaza.com',
          integration_provider: 'demo',
          integration_status: 'demo',
        }),
      }),
    );

    expect(res.status).toBe(500);
    expect(mockStoreDelete).toHaveBeenCalledTimes(1);
    const json = await res.json();
    expect(json.error).toContain('temizlenemedi');
  });
});
