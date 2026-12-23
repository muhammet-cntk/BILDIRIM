import {
  NotificationSettings,
  PublicNotificationItem,
  StoreEvent,
} from '@/lib/types';
import { maskCustomerName } from '@/lib/notifications/mask';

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

export function transformEventToPublicNotification(
  event: StoreEvent,
  settings: Pick<NotificationSettings, 'mask_customer_name' | 'show_product_image'>,
  now = new Date(),
): PublicNotificationItem {
  const payload = event.payload ?? {};
  const isDemo = event.source === 'demo';
  const actor = settings.mask_customer_name
    ? maskCustomerName(payload.customerName)
    : (payload.customerName?.trim() || 'Bir ziyaretçi');
  const cityPrefix = payload.city?.trim() ? `${payload.city.trim()} bölgesinden ` : '';
  const productTitle = payload.productTitle?.trim() || null;
  const timeText = formatRelativeTimeTr(event.occurred_at, now);

  let headline = '';
  let subtext = '';

  switch (event.event_type) {
    case 'order_completed':
      headline = `${cityPrefix}${actor} az önce sipariş verdi`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      break;
    case 'product_added_to_cart':
      headline = `${cityPrefix}${actor} sepetine ekledi`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      break;
    case 'product_viewed':
      headline = `${cityPrefix}${actor} bu ürünü inceliyor`;
      subtext = productTitle ? `${productTitle} • ${timeText}` : timeText;
      break;
    case 'campaign':
      headline = payload.campaignTitle?.trim() || 'Mağaza kampanyası';
      subtext = payload.campaignSubtitle?.trim() || timeText;
      break;
  }

  return {
    id: event.id,
    eventType: event.event_type,
    source: event.source,
    isDemo,
    headline,
    subtext,
    productTitle,
    productUrl: sanitizePublicUrl(payload.productUrl),
    productImageUrl: settings.show_product_image
      ? sanitizePublicUrl(payload.productImageUrl)
      : null,
    occurredAt: event.occurred_at,
  };
}
