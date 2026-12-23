import {
  IntegrationStatus,
  NotificationSettings,
  PublicNotificationItem,
  StoreEvent,
} from '@/lib/types';
import { transformEventToPublicNotification } from '@/lib/notifications/transform';

export interface SelectNotificationsParams {
  events: StoreEvent[];
  settings: NotificationSettings;
  integrationStatus: IntegrationStatus;
  limit?: number;
  now?: Date;
}

/**
 * Selects only eligible, verified notifications according to store settings and mode.
 * Demo events are strictly isolated from live provider/manual events.
 */
export function selectPublicNotifications({
  events,
  settings,
  integrationStatus,
  limit = 20,
  now = new Date(),
}: SelectNotificationsParams): PublicNotificationItem[] {
  if (!settings.enabled || settings.event_types.length === 0) {
    return [];
  }

  const allowedTypes = new Set(settings.event_types);
  const isDemoMode = integrationStatus === 'demo';

  const eligible = events
    .filter((event) => {
      if (!allowedTypes.has(event.event_type)) {
        return false;
      }

      if (isDemoMode) {
        return event.source === 'demo';
      }

      // Non-demo stores must never leak demo events or unverified events.
      return event.source !== 'demo' && event.verified === true;
    })
    .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
    .slice(0, limit);

  return eligible.map((event) =>
    transformEventToPublicNotification(event, settings, now),
  );
}
