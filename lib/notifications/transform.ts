import {
  NotificationSettings,
  PublicNotificationItem,
  StoreEvent,
  StoreProduct,
} from '@/lib/types';
import { maskCustomerName } from '@/lib/notifications/mask';
import {
  DEFAULT_ORDER_TEMPLATE,
  DEFAULT_PROMOTION_TEMPLATE,
} from '@/lib/validation/settings';

function sanitizePublicUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatRelativeTimeTr(isoDate: string, now = new Date()): string {
  const target = new Date(isoDate);
  const diffSeconds = Math.max(0, Math.floor((now.getTime() - target.getTime()) / 1000));

  if (diffSeconds < 60) return 'az önce';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} dakika önce`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} saat önce`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} gün önce`;
}

export function formatOrderText(
  template: string | undefined,
  params: {
    customerName: string;
    city?: string | null;
    productName?: string | null;
  },
): string {
  const base = template?.trim() || DEFAULT_ORDER_TEMPLATE;
  return base
    .replace(/\{customerName\}/g, params.customerName)
    .replace(/\{city\}/g, params.city?.trim() || '')
    .replace(/\{productName\}/g, params.productName?.trim() || 'ürün');
}

export function transformEventToPublicNotification(
  event: StoreEvent,
  settings: Pick<
    NotificationSettings,
    'mask_customer_name' | 'show_product_image' | 'show_city' | 'order_template'
  >,
  now = new Date(),
): PublicNotificationItem {
  const payload = event.payload ?? {};
  const isDemo = event.source === 'demo';
  const actor = settings.mask_customer_name
    ? maskCustomerName(payload.customerName)
    : (payload.customerName?.trim() || 'Bir ziyaretçi');
  const showCity = settings.show_city ?? true;
  const rawCity = showCity ? payload.city?.trim() || null : null;
  const cityPrefix = rawCity ? `${rawCity} bölgesinden ` : '';
  const productTitle = payload.productTitle?.trim() || null;
  const timeText = formatRelativeTimeTr(event.occurred_at, now);
  const customOrderTemplate = settings.order_template?.trim();
  const hasCustomOrderTemplate =
    Boolean(customOrderTemplate) && customOrderTemplate !== DEFAULT_ORDER_TEMPLATE;

  let headline = '';
  let subtext = '';
  let actionLabel = 'Satın alındı';

  switch (event.event_type) {
    case 'order_completed':
      headline = hasCustomOrderTemplate
        ? formatOrderText(customOrderTemplate, {
            customerName: actor,
            city: rawCity,
            productName: productTitle,
          })
        : `${cityPrefix}${actor} az önce sipariş verdi`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      actionLabel = 'Satın alındı';
      break;
    case 'product_added_to_cart':
      headline = `${cityPrefix}${actor} sepetine ekledi`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      actionLabel = 'Sepete eklendi';
      break;
    case 'product_viewed':
      headline = `${cityPrefix}${actor} bu ürünü inceliyor`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      actionLabel = 'İnceleniyor';
      break;
    case 'campaign':
      headline = payload.campaignTitle?.trim() || 'Mağaza kampanyası';
      subtext = payload.campaignSubtitle?.trim() || timeText;
      actionLabel = 'Kampanya';
      break;
  }

  return {
    id: event.id,
    eventType: event.event_type,
    source: event.source,
    isDemo,
    isPromotion: false,
    productId: null,
    headline,
    subtext,
    actorName:
      event.event_type === 'campaign'
        ? headline
        : event.event_type === 'order_completed' && hasCustomOrderTemplate
          ? headline
          : actor,
    city: event.event_type === 'campaign' ? null : rawCity,
    actionLabel,
    relativeTime: timeText,
    productTitle:
      event.event_type === 'campaign'
        ? payload.campaignSubtitle?.trim() || productTitle
        : productTitle,
    productUrl: sanitizePublicUrl(payload.productUrl),
    productImageUrl: settings.show_product_image
      ? sanitizePublicUrl(payload.productImageUrl)
      : null,
    occurredAt: event.occurred_at,
  };
}

export function formatPromotionText(
  template: string | undefined,
  productName: string,
  category?: string | null,
): string {
  const base = template?.trim() || DEFAULT_PROMOTION_TEMPLATE;
  return base
    .replace(/\{productName\}/g, productName)
    .replace(/\{category\}/g, category?.trim() || 'Koleksiyon');
}

export function transformProductToPublicNotification(
  product: StoreProduct,
  settings: Pick<NotificationSettings, 'show_product_image' | 'promotion_template'>,
  isDemo = false,
): PublicNotificationItem {
  const headline = formatPromotionText(
    settings.promotion_template,
    product.title,
    product.category,
  );
  const categoryText = product.category?.trim() || null;

  return {
    id: `promo-${product.id}`,
    eventType: 'campaign',
    source: isDemo ? 'demo' : 'provider',
    isDemo,
    isPromotion: true,
    productId: product.id,
    headline,
    subtext: categoryText ? `${categoryText} • Mağaza kataloğu` : 'Mağaza kataloğu',
    actorName: headline,
    city: null,
    actionLabel: categoryText || 'Öne çıkan ürün',
    relativeTime: 'Katalog ürünü',
    productTitle: product.title,
    productUrl: sanitizePublicUrl(product.product_url),
    productImageUrl: settings.show_product_image
      ? sanitizePublicUrl(product.image_url)
      : null,
    occurredAt: product.synced_at,
  };
}
