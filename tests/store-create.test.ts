import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetAuthenticatedContext = vi.fn();
const mockStoreInsert = vi.fn();
const mockStoreDelete = vi.fn();
const mockSettingsInsert = vi.fn();
const mockEventsInsert = vi.fn();

vi.mock('@/lib/auth', () => ({
  getAuthenticatedContext: () => mockGetAuthenticatedContext(),
}));

describe('POST /api/stores regression tests', () => {
  const userId = 'user-owner-1';
  const storeId = '550e8400-e29b-41d4-a716-446655440000';

  let storeDeleteError: { message: string } | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    storeDeleteError = null;

    mockStoreInsert.mockImplementation((payload: Record<string, unknown>) => ({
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
    }));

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
                insert: mockStoreInsert,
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

  it('forces integration_status=not_connected even when client sends connected for ikas', async () => {
    const { POST } = await import('@/app/api/stores/route');
    const res = await POST(
      new Request('http://localhost:3000/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Anadolu Butik',
          domain: 'anadolubutik.com',
          integration_provider: 'ikas',
          integration_status: 'connected',
        }),
      }),
    );

    expect(res.status).toBe(201);
    expect(mockStoreInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        integration_provider: 'ikas',
        integration_status: 'not_connected',
      }),
    );
    expect(mockStoreDelete).not.toHaveBeenCalled();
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
