import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getAppBaseUrl, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { listIntegrationMetadata } from '@/lib/integrations/registry';
import { getIkasOAuthConfig } from '@/lib/integrations/ikas/oauth';
import { getLicensePlanConfig } from '@/lib/licensing/config';
import { getRecentImpressionsStartIso } from '@/lib/analytics/impressions';
import { uuidSchema } from '@/lib/validation/public';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import {
  NotificationSettings,
  Store,
  StoreEvent,
  StoreLicense,
  StoreProduct,
} from '@/lib/types';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { StoreManagementTabs } from '@/components/dashboard/StoreManagementTabs';

interface StoreDetailPageProps {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ integration?: string; setup?: string; tab?: string }>;
}

export default async function StoreDetailPage({ params, searchParams }: StoreDetailPageProps) {
  if (!isSupabaseConfigured()) {
    redirect('/dashboard');
  }

  const [{ storeId }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(storeId).success) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: storeData } = await supabase
    .from('stores')
    .select('*')
    .eq('id', storeId)
    .eq('owner_id', user.id)
    .maybeSingle();

  if (!storeData) {
    notFound();
  }

  const store = storeData as Store;
  const thirtyDaysAgoIso = getRecentImpressionsStartIso(30);

  const [
    { data: settingsData },
    { data: eventsData },
    { count: eventCount },
    { count: impressionCount },
    { data: recentImpressionsData },
    productsResult,
    licenseResult,
  ] = await Promise.all([
    supabase.from('notification_settings').select('*').eq('store_id', storeId).maybeSingle(),
    supabase
      .from('store_events')
      .select('*')
      .eq('store_id', storeId)
      .order('occurred_at', { ascending: false })
      .limit(30),
    supabase
      .from('store_events')
      .select('id', { count: 'exact', head: true })
      .eq('store_id', storeId),
    supabase
      .from('notification_impressions')
      .select('id', { count: 'exact', head: true })
      .eq('store_id', storeId),
    supabase
      .from('notification_impressions')
      .select('shown_at')
      .eq('store_id', storeId)
      .gte('shown_at', thirtyDaysAgoIso)
      .order('shown_at', { ascending: true })
      .limit(5000),
    supabase
      .from('store_products')
      .select('*')
      .eq('store_id', storeId)
      .order('synced_at', { ascending: false })
      .limit(100),
    supabase
      .from('store_licenses')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle(),
  ]);

  const settings: NotificationSettings = (settingsData as NotificationSettings | null) ?? {
    store_id: store.id,
    ...DEFAULT_NOTIFICATION_SETTINGS,
    updated_at: new Date().toISOString(),
  };

  const events = (eventsData as StoreEvent[] | null) ?? [];
  const products = !productsResult.error
    ? ((productsResult.data as StoreProduct[] | null) ?? [])
    : [];
  const license = !licenseResult.error
    ? ((licenseResult.data as StoreLicense | null) ?? null)
    : null;
  const totalEvents = eventCount ?? events.length;
  const totalImpressions = impressionCount ?? 0;
  const recentImpressions = (recentImpressionsData as Array<{ shown_at: string }> | null) ?? [];
  const ikasOAuthReady = getIkasOAuthConfig() !== null;

  const initialTab =
    resolvedSearchParams.tab === 'design' ||
    resolvedSearchParams.tab === 'integration' ||
    resolvedSearchParams.tab === 'analytics' ||
    resolvedSearchParams.tab === 'settings' ||
    resolvedSearchParams.tab === 'overview'
      ? resolvedSearchParams.tab
      : undefined;

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200/80 pb-5">
          <div className="min-w-0">
            <Link
              href="/dashboard/stores"
              className="inline-flex items-center text-xs font-medium text-neutral-500 transition hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              ← Mağazalar
            </Link>
            <h1 className="mt-1.5 truncate text-xl font-semibold tracking-tight text-neutral-900">
              {store.name}
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500">
              {store.domain} · {store.timezone} · {store.currency}
            </p>
          </div>

          <div className="rounded-lg border border-neutral-200/80 bg-white px-4 py-2.5 text-right shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <p className="text-[11px] font-medium text-neutral-500">Toplam Gösterim</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
              {totalImpressions}
            </p>
          </div>
        </div>

        <StoreManagementTabs
          store={store}
          settings={settings}
          events={events}
          products={products}
          license={license}
          licensePlanConfig={getLicensePlanConfig()}
          recentImpressions={recentImpressions}
          totalEvents={totalEvents}
          totalImpressions={totalImpressions}
          appBaseUrl={getAppBaseUrl()}
          integrations={listIntegrationMetadata()}
          ikasOAuthReady={ikasOAuthReady}
          justConnected={
            resolvedSearchParams.integration === 'connected' &&
            store.integration_status === 'connected'
          }
          setupMode={resolvedSearchParams.setup === '1'}
          initialTab={initialTab}
        />
      </div>
    </DashboardShell>
  );
}
