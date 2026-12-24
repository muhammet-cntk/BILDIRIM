import { describe, expect, it } from 'vitest';
import {
  isWithinQuietHours,
  matchesKeywordFilter,
  selectPublicNotifications,
} from '@/lib/notifications/selector';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { NotificationSettings, StoreEvent } from '@/lib/types';

const baseSettings: NotificationSettings = {
  store_id: '550e8400-e29b-41d4-a716-446655440000',
  ...DEFAULT_NOTIFICATION_SETTINGS,
  updated_at: '2026-12-23T07:00:00.000Z',
};

const sampleEvents: StoreEvent[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    store_id: baseSettings.store_id,
    provider_event_id: 'ext-1',
    event_type: 'order_completed',
    source: 'provider',
    verified: true,
    occurred_at: '2026-12-23T07:05:00.000Z',
    payload: {
      customerName: 'Ayşe Kaya',
      city: 'İstanbul',
      productTitle: 'Keten Gömlek',
      productImageUrl: 'https://example.com/img.jpg',
    },
    created_at: '2026-12-23T07:05:00.000Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    store_id: baseSettings.store_id,
    provider_event_id: null,
    event_type: 'order_completed',
    source: 'demo',
    verified: true,
    occurred_at: '2026-12-23T07:06:00.000Z',
    payload: {
      customerName: 'Demo Müşteri',
      productTitle: 'Demo Ürün',
    },
    created_at: '2026-12-23T07:06:00.000Z',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    store_id: baseSettings.store_id,
    provider_event_id: 'ext-unverified',
    event_type: 'order_completed',
    source: 'provider',
    verified: false,
    occurred_at: '2026-12-23T07:07:00.000Z',
    payload: {
      customerName: 'Doğrulanmamış Kişi',
    },
    created_at: '2026-12-23T07:07:00.000Z',
  },
];

describe('selectPublicNotifications', () => {
  it('never mixes demo or unverified events into connected stores', () => {
    const result = selectPublicNotifications({
      events: sampleEvents,
      settings: baseSettings,
      integrationStatus: 'connected',
      now: new Date('2026-12-23T07:10:00.000Z'),
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result[0].isDemo).toBe(false);
    expect(result[0].headline).toContain('Ayşe K.');
  });

  it('only returns demo events when store is in demo mode', () => {
    const result = selectPublicNotifications({
      events: sampleEvents,
      settings: baseSettings,
      integrationStatus: 'demo',
      now: new Date('2026-12-23T07:10:00.000Z'),
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('22222222-2222-2222-2222-222222222222');
    expect(result[0].isDemo).toBe(true);
  });

  it('returns empty list when notifications are disabled', () => {
    const result = selectPublicNotifications({
      events: sampleEvents,
      settings: { ...baseSettings, enabled: false },
      integrationStatus: 'demo',
    });

    expect(result).toEqual([]);
  });

  it('filters by event_types and hides product image when show_product_image is false', () => {
    const allTypesEvents: StoreEvent[] = [
      ...sampleEvents,
      {
        id: '44444444-4444-4444-4444-444444444444',
        store_id: baseSettings.store_id,
        provider_event_id: null,
        event_type: 'campaign',
        source: 'manual',
        verified: true,
        occurred_at: '2026-12-23T07:08:00.000Z',
        payload: {
          campaignTitle: 'Ücretsiz Kargo',
          campaignSubtitle: '1.000 TL üzeri siparişlerde',
        },
        created_at: '2026-12-23T07:08:00.000Z',
      },
    ];

    const result = selectPublicNotifications({
      events: allTypesEvents,
      settings: {
        ...baseSettings,
        event_types: ['campaign'],
        show_product_image: false,
      },
      integrationStatus: 'connected',
      now: new Date('2026-12-23T07:10:00.000Z'),
    });

    expect(result).toHaveLength(1);
    expect(result[0].eventType).toBe('campaign');
    expect(result[0].headline).toBe('Ücretsiz Kargo');
    expect(result[0].productImageUrl).toBeNull();
  });

  it('respects overnight quiet hours in store timezone', () => {
    // 20:30 UTC is 23:30 in Europe/Istanbul (UTC+3)
    const lateIstanbul = new Date('2026-12-23T20:30:00.000Z');
    expect(
      isWithinQuietHours({
        enabled: true,
        start: '23:00',
        end: '08:00',
        timeZone: 'Europe/Istanbul',
        now: lateIstanbul,
      }),
    ).toBe(true);

    // 10:00 UTC is 13:00 in Europe/Istanbul (outside 23:00 - 08:00)
    const noonIstanbul = new Date('2026-12-23T10:00:00.000Z');
    expect(
      isWithinQuietHours({
        enabled: true,
        start: '23:00',
        end: '08:00',
        timeZone: 'Europe/Istanbul',
        now: noonIstanbul,
      }),
    ).toBe(false);

    const silenced = selectPublicNotifications({
      events: sampleEvents,
      settings: {
        ...baseSettings,
        quiet_hours_enabled: true,
        quiet_hours_start: '23:00',
        quiet_hours_end: '08:00',
      },
      integrationStatus: 'connected',
      storeTimezone: 'Europe/Istanbul',
      now: lateIstanbul,
    });
    expect(silenced).toEqual([]);
  });

  it('filters by order_lookback_days, keyword_filter, show_city, and order_template', () => {
    expect(matchesKeywordFilter(['Keten Gömlek', 'Giyim'], 'keten, şapka')).toBe(true);
    expect(matchesKeywordFilter(['Deri Kartlık', 'Aksesuar'], 'keten, şapka')).toBe(false);

    const oldEvent: StoreEvent = {
      ...sampleEvents[0],
      id: 'old-event',
      occurred_at: '2026-11-01T07:05:00.000Z',
    };

    const result = selectPublicNotifications({
      events: [sampleEvents[0], oldEvent],
      settings: {
        ...baseSettings,
        order_lookback_days: 7,
        keyword_filter: 'keten',
        show_city: false,
        order_template: '{customerName} — {productName} aldı',
      },
      integrationStatus: 'connected',
      now: new Date('2026-12-24T10:00:00.000Z'),
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('11111111-1111-1111-1111-111111111111');
    expect(result[0]?.city).toBeNull();
    expect(result[0]?.headline).toBe('Ayşe K. — Keten Gömlek aldı');
  });
});
