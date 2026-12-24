import { describe, expect, it, vi } from 'vitest';
import { selectPublicNotifications } from '@/lib/notifications/selector';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { NotificationSettings, StoreEvent, StoreProduct } from '@/lib/types';

const mockRequireStoreOwnership = vi.fn();

vi.mock('@/lib/auth', () => ({
  requireStoreOwnership: (...args: unknown[]) => mockRequireStoreOwnership(...args),
}));

const STORE_ID = '550e8400-e29b-41d4-a716-446655440000';

const baseSettings: NotificationSettings = {
  store_id: STORE_ID,
  ...DEFAULT_NOTIFICATION_SETTINGS,
  updated_at: '2026-12-24T00:00:00Z',
};

const sampleOrderEvent: StoreEvent = {
  id: 'ev-1',
  store_id: STORE_ID,
  provider_event_id: 'ord-1',
  event_type: 'order_completed',
  source: 'provider',
  verified: true,
  occurred_at: '2026-12-24T10:00:00Z',
  payload: {
    customerName: 'Emre Kaya',
    city: 'İstanbul',
    productTitle: 'Siyah Hoodie',
    productUrl: 'https://magaza.com/siyah-hoodie',
  },
  created_at: '2026-12-24T10:00:00Z',
};

const sampleProducts: StoreProduct[] = [
  {
    id: 'prod-1',
    store_id: STORE_ID,
    external_product_id: 'ikas-1',
    title: 'Keten Gömlek',
    category: 'Giyim',
    image_url: 'https://cdn.myikas.com/images/1/image_900.webp',
    product_url: 'https://magaza.com/keten-gomlek',
    is_promoted: true,
    synced_at: '2026-12-24T11:00:00Z',
    created_at: '2026-12-24T11:00:00Z',
    updated_at: '2026-12-24T11:00:00Z',
  },
  {
    id: 'prod-2',
    store_id: STORE_ID,
    external_product_id: 'ikas-2',
    title: 'Deri Kartlık',
    category: 'Aksesuar',
    image_url: null,
    product_url: 'https://magaza.com/deri-kartlik',
    is_promoted: false,
    synced_at: '2026-12-24T10:30:00Z',
    created_at: '2026-12-24T10:30:00Z',
    updated_at: '2026-12-24T10:30:00Z',
  },
];

describe('Notification modes: orders_only, smart_promotions, hybrid', () => {
  it('returns only promoted products in smart_promotions mode without purchase claims', () => {
    const result = selectPublicNotifications({
      events: [sampleOrderEvent],
      products: sampleProducts,
      settings: {
        ...baseSettings,
        notification_mode: 'smart_promotions',
        promotion_template: 'Öne çıkan ürün: {productName}',
      },
      integrationStatus: 'connected',
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.isPromotion).toBe(true);
    expect(result[0]?.headline).toBe('Öne çıkan ürün: Keten Gömlek');
    expect(result[0]?.productUrl).toBe('https://magaza.com/keten-gomlek');
    expect(result[0]?.actionLabel).toBe('Giyim');
  });

  it('prioritizes real orders and falls back to promoted products in hybrid mode', () => {
    const withOrders = selectPublicNotifications({
      events: [sampleOrderEvent],
      products: sampleProducts,
      settings: { ...baseSettings, notification_mode: 'hybrid' },
      integrationStatus: 'connected',
    });

    expect(withOrders).toHaveLength(2);
    expect(withOrders[0]?.isPromotion).toBe(false);
    expect(withOrders[0]?.productTitle).toBe('Siyah Hoodie');
    expect(withOrders[1]?.isPromotion).toBe(true);

    const withoutOrders = selectPublicNotifications({
      events: [],
      products: sampleProducts,
      settings: { ...baseSettings, notification_mode: 'hybrid' },
      integrationStatus: 'connected',
    });

    expect(withoutOrders).toHaveLength(1);
    expect(withoutOrders[0]?.isPromotion).toBe(true);

    const emptyAll = selectPublicNotifications({
      events: [],
      products: [],
      settings: { ...baseSettings, notification_mode: 'hybrid' },
      integrationStatus: 'connected',
    });
    expect(emptyAll).toHaveLength(0);
  });

  it('blocks ikas product sync when store is not connected to ikas', async () => {
    mockRequireStoreOwnership.mockResolvedValue({
      ok: true,
      context: { userId: 'u1' },
      store: {
        id: STORE_ID,
        owner_id: 'u1',
        name: 'Demo',
        domain: 'demo.com',
        integration_provider: 'demo',
        integration_status: 'demo',
      },
    });

    const { POST } = await import('@/app/api/stores/[storeId]/products/sync/route');
    const res = await POST(
      new Request(`https://app.example.com/api/stores/${STORE_ID}/products/sync`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ storeId: STORE_ID }) },
    );

    expect(res.status).toBe(400);
  }, 15_000);
});
