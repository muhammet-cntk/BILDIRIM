import {
  IntegrationStatus,
  NotificationSettings,
  PublicNotificationItem,
  StoreEvent,
  StoreProduct,
} from '@/lib/types';
import {
  transformEventToPublicNotification,
  transformProductToPublicNotification,
} from '@/lib/notifications/transform';

export interface SelectNotificationsParams {
  events: StoreEvent[];
  products?: StoreProduct[];
  settings: NotificationSettings;
  integrationStatus: IntegrationStatus;
  storeTimezone?: string;
  limit?: number;
  now?: Date;
}

function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map((n) => Number.parseInt(n, 10));
  return h * 60 + m;
}

function getCurrentMinutesInTimezone(timeZone: string, now: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const hourPart = Number.parseInt(
      parts.find((p) => p.type === 'hour')?.value ?? '0',
      10,
    );
    const minutePart = Number.parseInt(
      parts.find((p) => p.type === 'minute')?.value ?? '0',
      10,
    );
    return (hourPart % 24) * 60 + minutePart;
  } catch {
    return now.getUTCHours() * 60 + now.getUTCMinutes();
  }
}

export function isWithinQuietHours(params: {
  enabled?: boolean;
  start?: string;
  end?: string;
  timeZone?: string;
  now?: Date;
}): boolean {
  if (!params.enabled) return false;
  const startMinutes = parseTimeToMinutes(params.start ?? '23:00');
  const endMinutes = parseTimeToMinutes(params.end ?? '08:00');
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) {
    return false;
  }

  const currentMinutes = getCurrentMinutesInTimezone(
    params.timeZone || 'Europe/Istanbul',
    params.now ?? new Date(),
  );

  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }

  // Overnight range (e.g. 23:00 -> 08:00)
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function matchesKeywordFilter(
  candidates: Array<string | null | undefined>,
  keywordFilter?: string,
): boolean {
  const raw = keywordFilter?.trim();
  if (!raw) return true;

  const keywords = raw
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length > 0);

  if (keywords.length === 0) return true;

  const haystack = candidates
    .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    .join(' ')
    .toLowerCase();

  return keywords.some((kw) => haystack.includes(kw));
}

function reduceBackToBackRepetition(
  items: PublicNotificationItem[],
): PublicNotificationItem[] {
  if (items.length <= 1) return items;

  const result: PublicNotificationItem[] = [];
  let lastProductKey: string | null = null;

  for (const item of items) {
    const key = (item.productTitle || item.headline).trim().toLowerCase();
    if (key && key === lastProductKey) {
      continue;
    }
    result.push(item);
    lastProductKey = key;
  }

  return result.length > 0 ? result : items.slice(0, 1);
}

/**
 * Selects only eligible, verified notifications according to store settings and mode.
 * Demo events are strictly isolated from live provider/manual events.
 */
export function selectPublicNotifications({
  events,
  products = [],
  settings,
  integrationStatus,
  storeTimezone = 'Europe/Istanbul',
  limit = 20,
  now = new Date(),
}: SelectNotificationsParams): PublicNotificationItem[] {
  if (!settings.enabled) {
    return [];
  }

  if (
    isWithinQuietHours({
      enabled: settings.quiet_hours_enabled,
      start: settings.quiet_hours_start,
      end: settings.quiet_hours_end,
      timeZone: storeTimezone,
      now,
    })
  ) {
    return [];
  }

  const mode = settings.notification_mode ?? 'orders_only';
  const isDemoMode = integrationStatus === 'demo';
  const allowedTypes = new Set(settings.event_types);
  const lookbackDays = settings.order_lookback_days ?? 30;
  const lookbackCutoffMs = now.getTime() - lookbackDays * 86_400_000;

  const eligibleEvents =
    settings.event_types.length === 0
      ? []
      : events
          .filter((event) => {
            if (!allowedTypes.has(event.event_type)) {
              return false;
            }
            if (isDemoMode) {
              if (event.source !== 'demo') return false;
            } else {
              // Non-demo stores must never leak demo events or unverified events.
              if (event.source === 'demo' || event.verified !== true) return false;
            }

            const occurredMs = new Date(event.occurred_at).getTime();
            if (!Number.isNaN(occurredMs) && occurredMs < lookbackCutoffMs) {
              return false;
            }

            return matchesKeywordFilter(
              [event.payload?.productTitle, event.payload?.campaignTitle],
              settings.keyword_filter,
            );
          })
          .sort(
            (a, b) =>
              new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime(),
          )
          .map((event) => transformEventToPublicNotification(event, settings, now));

  const promotedProducts = products
    .filter(
      (product) =>
        product.is_promoted &&
        matchesKeywordFilter([product.title, product.category], settings.keyword_filter),
    )
    .sort(
      (a, b) =>
        new Date(b.synced_at).getTime() - new Date(a.synced_at).getTime(),
    )
    .map((product) =>
      transformProductToPublicNotification(product, settings, isDemoMode),
    );

  if (mode === 'smart_promotions') {
    return reduceBackToBackRepetition(promotedProducts).slice(0, limit);
  }

  if (mode === 'hybrid') {
    const dedupedOrders = reduceBackToBackRepetition(eligibleEvents);
    if (dedupedOrders.length === 0) {
      return reduceBackToBackRepetition(promotedProducts).slice(0, limit);
    }
    const remaining = Math.max(0, limit - dedupedOrders.length);
    if (remaining === 0 || promotedProducts.length === 0) {
      return dedupedOrders.slice(0, limit);
    }
    const existingTitles = new Set(
      dedupedOrders.map((item) => (item.productTitle || '').trim().toLowerCase()),
    );
    const supplementaryPromos = promotedProducts.filter(
      (promo) => !existingTitles.has((promo.productTitle || '').trim().toLowerCase()),
    );
    return [...dedupedOrders, ...supplementaryPromos].slice(0, limit);
  }

  return eligibleEvents.slice(0, limit);
}
