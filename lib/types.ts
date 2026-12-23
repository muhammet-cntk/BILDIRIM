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

export interface NotificationTheme {
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  borderColor: string;
  borderRadius: number;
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
  event_types: EventType[];
  position: NotificationPosition;
  initial_delay_seconds: number;
  interval_seconds: number;
  max_per_session: number;
  display_duration_seconds: number;
  show_product_image: boolean;
  mask_customer_name: boolean;
  show_on_mobile: boolean;
  theme: NotificationTheme;
  updated_at: string;
}

export interface PublicNotificationItem {
  id: string;
  eventType: EventType;
  source: EventSource;
  isDemo: boolean;
  headline: string;
  subtext: string;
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
