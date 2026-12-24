import { z } from 'zod';
import {
  EVENT_TYPES,
  NOTIFICATION_MODES,
  NOTIFICATION_POSITIONS,
  NOTIFICATION_THEME_PRESETS,
} from '@/lib/types';

export const DEFAULT_PROMOTION_TEMPLATE = 'Öne çıkan ürün: {productName}';
export const DEFAULT_ORDER_TEMPLATE = '{customerName} az önce sipariş verdi';

const timeHHMMSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Saat biçimi SS:DD olmalıdır (ör. 23:00).');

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
  preset: z.enum(NOTIFICATION_THEME_PRESETS).default('modern'),
});

export const notificationSettingsSchema = z.object({
  enabled: z.boolean(),
  notification_mode: z.enum(NOTIFICATION_MODES).default('orders_only'),
  promotion_template: z
    .string()
    .trim()
    .min(3, 'Tanıtım metni en az 3 karakter olmalıdır.')
    .max(160, 'Tanıtım metni en fazla 160 karakter olabilir.')
    .default(DEFAULT_PROMOTION_TEMPLATE),
  order_template: z
    .string()
    .trim()
    .min(3, 'Sipariş metni en az 3 karakter olmalıdır.')
    .max(160, 'Sipariş metni en fazla 160 karakter olabilir.')
    .default(DEFAULT_ORDER_TEMPLATE),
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
  show_city: z.boolean().default(true),
  show_on_mobile: z.boolean(),
  loop_notifications: z.boolean().default(false),
  quiet_hours_enabled: z.boolean().default(false),
  quiet_hours_start: timeHHMMSchema.default('23:00'),
  quiet_hours_end: timeHHMMSchema.default('08:00'),
  keyword_filter: z
    .string()
    .trim()
    .max(200, 'Anahtar kelime filtresi en fazla 200 karakter olabilir.')
    .default(''),
  order_lookback_days: z
    .union([z.literal(7), z.literal(30), z.literal(90)])
    .default(30),
  theme: notificationThemeSchema,
});

export type NotificationSettingsInput = z.infer<typeof notificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsInput = {
  enabled: true,
  notification_mode: 'orders_only',
  promotion_template: DEFAULT_PROMOTION_TEMPLATE,
  order_template: DEFAULT_ORDER_TEMPLATE,
  event_types: ['order_completed', 'product_added_to_cart', 'product_viewed', 'campaign'],
  position: 'bottom_left',
  initial_delay_seconds: 4,
  interval_seconds: 12,
  max_per_session: 5,
  display_duration_seconds: 6,
  show_product_image: true,
  mask_customer_name: true,
  show_city: true,
  show_on_mobile: true,
  loop_notifications: false,
  quiet_hours_enabled: false,
  quiet_hours_start: '23:00',
  quiet_hours_end: '08:00',
  keyword_filter: '',
  order_lookback_days: 30,
  theme: {
    backgroundColor: '#14171a',
    textColor: '#f8fafc',
    accentColor: '#10b981',
    borderColor: '#2a2f36',
    borderRadius: 14,
    preset: 'modern',
  },
};
