import { z } from 'zod';
import { EVENT_TYPES, NOTIFICATION_POSITIONS } from '@/lib/types';

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Geçerli bir hex renk kodu girin (ör. #ffffff).');

export const notificationThemeSchema = z.object({
  backgroundColor: hexColorSchema.default('#ffffff'),
  textColor: hexColorSchema.default('#0f172a'),
  accentColor: hexColorSchema.default('#0f766e'),
  borderColor: hexColorSchema.default('#e2e8f0'),
  borderRadius: z.number().int().min(0).max(24).default(12),
});

export const notificationSettingsSchema = z.object({
  enabled: z.boolean(),
  event_types: z
    .array(z.enum(EVENT_TYPES))
    .min(1, 'En az bir olay türü seçilmelidir.'),
  position: z.enum(NOTIFICATION_POSITIONS),
  initial_delay_seconds: z
    .number()
    .int()
    .min(0, 'İlk gecikme 0 saniyeden küçük olamaz.')
    .max(120, 'İlk gecikme en fazla 120 saniye olabilir.'),
  interval_seconds: z
    .number()
    .int()
    .min(3, 'Bildirimler arası süre en az 3 saniye olmalıdır.')
    .max(300, 'Bildirimler arası süre en fazla 300 saniye olabilir.'),
  max_per_session: z
    .number()
    .int()
    .min(1, 'Oturum başına en az 1 bildirim seçilmelidir.')
    .max(50, 'Oturum başına en fazla 50 bildirim gösterilebilir.'),
  display_duration_seconds: z
    .number()
    .int()
    .min(2, 'Gösterim süresi en az 2 saniye olmalıdır.')
    .max(30, 'Gösterim süresi en fazla 30 saniye olabilir.'),
  show_product_image: z.boolean(),
  mask_customer_name: z.boolean(),
  show_on_mobile: z.boolean(),
  theme: notificationThemeSchema,
});

export type NotificationSettingsInput = z.infer<typeof notificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsInput = {
  enabled: true,
  event_types: ['order_completed', 'product_added_to_cart', 'product_viewed', 'campaign'],
  position: 'bottom_left',
  initial_delay_seconds: 4,
  interval_seconds: 12,
  max_per_session: 5,
  display_duration_seconds: 6,
  show_product_image: true,
  mask_customer_name: true,
  show_on_mobile: true,
  theme: {
    backgroundColor: '#ffffff',
    textColor: '#0f172a',
    accentColor: '#0f766e',
    borderColor: '#e2e8f0',
    borderRadius: 12,
  },
};
