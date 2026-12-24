export const EVENT_TYPES = [
  'order_completed',
  'product_added_to_cart',
  'product_viewed',
  'campaign',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_SOURCES = ['provider', 'demo', 'manual'] as const;
export type EventSource = (typeof EVENT_SOURCES)[number];

export const INTEGRATION_PROVIDERS = [
  'none',
  'demo',
  'shopify',
  'woocommerce',
  'ikas',
  'custom',
] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const INTEGRATION_STATUSES = [
  'connected',
  'pending',
  'error',
  'demo',
  'not_connected',
] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const NOTIFICATION_POSITIONS = ['bottom_left', 'bottom_right'] as const;
export type NotificationPosition = (typeof NOTIFICATION_POSITIONS)[number];

export const NOTIFICATION_THEME_PRESETS = ['minimal', 'modern', 'compact', 'adaptive'] as const;
export type NotificationThemePreset = (typeof NOTIFICATION_THEME_PRESETS)[number];

export const NOTIFICATION_MODES = ['orders_only', 'smart_promotions', 'hybrid'] as const;
export type NotificationMode = (typeof NOTIFICATION_MODES)[number];

export const LICENSE_STATUSES = ['pending', 'active', 'expired'] as const;
export type LicenseStatus = (typeof LICENSE_STATUSES)[number];

export interface StoreLicense {
  store_id: string;
  status: LicenseStatus;
  plan_name: string;
  price_try: number;
  duration_days: number;
  starts_at: string | null;
  ends_at: string | null;
  payment_request_note: string | null;
  payment_requested_at: string | null;
  activated_by: string | null;
  activated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationTheme {
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  borderColor: string;
  borderRadius: number;
  preset?: NotificationThemePreset;
}

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  domain: string;
  timezone: string;
  currency: string;
  integration_provider: IntegrationProvider;
  integration_status: IntegrationStatus;
  created_at: string;
  updated_at: string;
}

export interface StoreEventPayload {
  customerName?: string;
  city?: string;
  productTitle?: string;
  productUrl?: string;
  productImageUrl?: string;
  campaignTitle?: string;
  campaignSubtitle?: string;
  priceText?: string;
}

export interface StoreEvent {
  id: string;
  store_id: string;
  provider_event_id: string | null;
  event_type: EventType;
  source: EventSource;
  verified: boolean;
  occurred_at: string;
  payload: StoreEventPayload;
  created_at: string;
}

export interface NotificationSettings {
  store_id: string;
  enabled: boolean;
  notification_mode?: NotificationMode;
  promotion_template?: string;
  order_template?: string;
  event_types: EventType[];
  position: NotificationPosition;
  initial_delay_seconds: number;
  interval_seconds: number;
  max_per_session: number;
  display_duration_seconds: number;
  show_product_image: boolean;
  mask_customer_name: boolean;
  show_city?: boolean;
  show_on_mobile: boolean;
  loop_notifications?: boolean;
  quiet_hours_enabled?: boolean;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  keyword_filter?: string;
  order_lookback_days?: 7 | 30 | 90;
  theme: NotificationTheme;
  updated_at: string;
}

export interface StoreProduct {
  id: string;
  store_id: string;
  external_product_id: string;
  title: string;
  category: string | null;
  image_url: string | null;
  product_url: string | null;
  is_promoted: boolean;
  synced_at: string;
  created_at: string;
  updated_at: string;
}

export interface PublicNotificationItem {
  id: string;
  eventType: EventType;
  source: EventSource;
  isDemo: boolean;
  isPromotion?: boolean;
  productId?: string | null;
  headline: string;
  subtext: string;
  actorName?: string;
  city?: string | null;
  actionLabel?: string;
  relativeTime?: string;
  productTitle: string | null;
  productUrl: string | null;
  productImageUrl: string | null;
  occurredAt: string;
}

export interface PublicNotificationsResponse {
  storeId: string;
  storeName: string;
  integrationStatus: IntegrationStatus;
  isDemoMode: boolean;
  settings: {
    enabled: boolean;
    position: NotificationPosition;
    initialDelaySeconds: number;
    intervalSeconds: number;
    maxPerSession: number;
    displayDurationSeconds: number;
    showProductImage: boolean;
    showOnMobile: boolean;
    loopNotifications?: boolean;
    theme: NotificationTheme;
  };
  notifications: PublicNotificationItem[];
}

/**
 * Safe integration DTO for API responses and UI.
 * Never includes encrypted token columns.
 */
export interface StoreIntegrationPublicDto {
  id: string;
  store_id: string;
  provider: Exclude<IntegrationProvider, 'none' | 'demo'>;
  external_merchant_id: string | null;
  external_store_name: string | null;
  scopes: string[];
  status: 'connected' | 'pending' | 'error' | 'not_connected' | 'disconnected';
  token_expires_at: string | null;
  last_verified_at: string | null;
  last_error: string | null;
  updated_at: string;
}

/**
 * Official ikas OAuth token endpoint response shape.
 * refresh_token is optional because Private App / some flows omit it.
 */
export interface IkasOAuthTokenResponse {
  access_token: string;
  refresh_token?: string | null;
  token_type: string;
  expires_in: number;
}
