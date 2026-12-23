import { describe, expect, it } from 'vitest';
import { createStoreSchema } from '@/lib/validation/store';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  notificationSettingsSchema,
} from '@/lib/validation/settings';
import { recordImpressionSchema } from '@/lib/validation/public';

describe('Zod validation schemas', () => {
  it('normalizes store domain and rejects invalid domains', () => {
    const valid = createStoreSchema.safeParse({
      name: 'Anadolu Butik',
      domain: 'https://www.anadolubutik.com/urunler',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.domain).toBe('www.anadolubutik.com');
    }

    const invalid = createStoreSchema.safeParse({
      name: 'Test',
      domain: 'not a domain',
    });
    expect(invalid.success).toBe(false);
  });

  it('rejects negative delays and invalid theme colors in notification settings', () => {
    const invalidDelay = notificationSettingsSchema.safeParse({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      initial_delay_seconds: -1,
    });
    expect(invalidDelay.success).toBe(false);

    const invalidColor = notificationSettingsSchema.safeParse({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      theme: {
        ...DEFAULT_NOTIFICATION_SETTINGS.theme,
        accentColor: 'red',
      },
    });
    expect(invalidColor.success).toBe(false);
  });

  it('validates public impression payload', () => {
    const ok = recordImpressionSchema.safeParse({
      eventId: '550e8400-e29b-41d4-a716-446655440000',
      sessionId: 'session-12345678',
    });
    expect(ok.success).toBe(true);

    const bad = recordImpressionSchema.safeParse({
      eventId: 'not-a-uuid',
      sessionId: 'short',
    });
    expect(bad.success).toBe(false);
  });
});
