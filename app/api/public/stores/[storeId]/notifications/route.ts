import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getServiceRoleKey } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import {
  buildStorefrontCorsHeaders,
  isOriginAllowedForStore,
} from '@/lib/security/cors';
import { uuidSchema } from '@/lib/validation/public';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { selectPublicNotifications } from '@/lib/notifications/selector';
import { isStoreLicenseAllowsNotifications } from '@/lib/licensing/config';
import {
  NotificationSettings,
  PublicNotificationsResponse,
  Store,
  StoreEvent,
  StoreLicense,
  StoreProduct,
} from '@/lib/types';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function OPTIONS(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success || !isSupabaseConfigured() || !getServiceRoleKey()) {
    return new NextResponse(null, { status: 204 });
  }

  const admin = createSupabaseAdminClient();
  const { data: store } = await admin
    .from('stores')
    .select('domain')
    .eq('id', storeId)
    .maybeSingle();

  const headers = store
    ? buildStorefrontCorsHeaders(request.headers.get('origin'), store.domain)
    : { Vary: 'Origin' };

  return new NextResponse(null, { status: 204, headers });
}

export async function GET(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const rate = checkRateLimit(`public-notif:${storeId}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'İstek sınırı aşıldı.' },
      { status: 429 },
    );
  }

  if (!isSupabaseConfigured() || !getServiceRoleKey()) {
    return NextResponse.json(
      { error: 'Sunucu veritabanı bağlantısı yapılandırılmamış.' },
      { status: 503 },
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: store, error: storeError } = await admin
    .from('stores')
    .select('id, name, domain, timezone, integration_status')
    .eq('id', storeId)
    .maybeSingle();

  if (storeError || !store) {
    return NextResponse.json({ error: 'Mağaza bulunamadı.' }, { status: 404 });
  }

  const origin = request.headers.get('origin');
  const corsHeaders = buildStorefrontCorsHeaders(origin, store.domain);

  if (!isOriginAllowedForStore(origin, store.domain)) {
    return NextResponse.json(
      { error: 'Bu origin için bildirim erişimi izinli değil.' },
      { status: 403, headers: corsHeaders },
    );
  }

  const [{ data: settingsRow }, licenseResult] = await Promise.all([
    admin.from('notification_settings').select('*').eq('store_id', storeId).maybeSingle(),
    admin.from('store_licenses').select('status, ends_at').eq('store_id', storeId).maybeSingle(),
  ]);

  const license =
    licenseResult && !licenseResult.error
      ? ((licenseResult.data as Pick<StoreLicense, 'status' | 'ends_at'> | null) ?? null)
      : null;

  const settings: NotificationSettings = (settingsRow as NotificationSettings | null) ?? {
    store_id: storeId,
    ...DEFAULT_NOTIFICATION_SETTINGS,
    updated_at: new Date().toISOString(),
  };

  const licenseAllows = isStoreLicenseAllowsNotifications({
    license,
    integrationStatus: store.integration_status as Store['integration_status'],
  });

  if (!settings.enabled || !licenseAllows) {
    const emptyPayload: PublicNotificationsResponse = {
      storeId: store.id,
      storeName: store.name,
      integrationStatus: store.integration_status as Store['integration_status'],
      isDemoMode: store.integration_status === 'demo',
      settings: {
        enabled: false,
        position: settings.position,
        initialDelaySeconds: settings.initial_delay_seconds,
        intervalSeconds: settings.interval_seconds,
        maxPerSession: settings.max_per_session,
        displayDurationSeconds: settings.display_duration_seconds,
        showProductImage: settings.show_product_image,
        showOnMobile: settings.show_on_mobile,
        theme: settings.theme,
      },
      notifications: [],
    };
    return NextResponse.json(emptyPayload, { headers: corsHeaders });
  }

  const mode = settings.notification_mode ?? 'orders_only';
  const needsEvents = mode === 'orders_only' || mode === 'hybrid';
  const needsProducts = mode === 'smart_promotions' || mode === 'hybrid';

  const [{ data: events }, productsResult] = await Promise.all([
    needsEvents
      ? admin
          .from('store_events')
          .select('id, store_id, provider_event_id, event_type, source, verified, occurred_at, payload, created_at')
          .eq('store_id', storeId)
          .eq('verified', true)
          .order('occurred_at', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
    needsProducts
      ? admin
          .from('store_products')
          .select('*')
          .eq('store_id', storeId)
          .eq('is_promoted', true)
          .order('synced_at', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const products =
    productsResult && !('error' in productsResult && productsResult.error)
      ? ((productsResult.data as StoreProduct[] | null) ?? [])
      : [];

  const notifications = selectPublicNotifications({
    events: (events as StoreEvent[] | null) ?? [],
    products,
    settings,
    integrationStatus: store.integration_status as Store['integration_status'],
    storeTimezone: store.timezone,
    limit: 20,
  });

  const responsePayload: PublicNotificationsResponse = {
    storeId: store.id,
    storeName: store.name,
    integrationStatus: store.integration_status as Store['integration_status'],
    isDemoMode: store.integration_status === 'demo',
    settings: {
      enabled: settings.enabled,
      position: settings.position,
      initialDelaySeconds: settings.initial_delay_seconds,
      intervalSeconds: settings.interval_seconds,
      maxPerSession: settings.max_per_session,
      displayDurationSeconds: settings.display_duration_seconds,
      showProductImage: settings.show_product_image,
      showOnMobile: settings.show_on_mobile,
      loopNotifications: settings.loop_notifications ?? false,
      theme: settings.theme,
    },
    notifications,
  };

  return NextResponse.json(responsePayload, {
    headers: {
      ...corsHeaders,
      'Cache-Control': 'no-store',
    },
  });
}
