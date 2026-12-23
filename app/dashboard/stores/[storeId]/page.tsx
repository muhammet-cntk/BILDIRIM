import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getAppBaseUrl, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { listIntegrationMetadata } from '@/lib/integrations/registry';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { NotificationSettings, Store, StoreEvent } from '@/lib/types';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { IntegrationCard } from '@/components/dashboard/IntegrationCard';
import { NotificationSettingsForm } from '@/components/dashboard/NotificationSettingsForm';
import { StoreSettingsForm } from '@/components/dashboard/StoreSettingsForm';
import { EventsTable } from '@/components/dashboard/EventsTable';

interface StoreDetailPageProps {
  params: Promise<{ storeId: string }>;
}

export default async function StoreDetailPage({ params }: StoreDetailPageProps) {
  if (!isSupabaseConfigured()) {
    redirect('/dashboard');
  }

  const { storeId } = await params;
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

  const [{ data: settingsData }, { data: eventsData }, { count: impressionCount }] =
    await Promise.all([
      supabase
        .from('notification_settings')
        .select('*')
        .eq('store_id', storeId)
        .maybeSingle(),
      supabase
        .from('store_events')
        .select('*')
        .eq('store_id', storeId)
        .order('occurred_at', { ascending: false })
        .limit(30),
      supabase
        .from('notification_impressions')
        .select('id', { count: 'exact', head: true })
        .eq('store_id', storeId),
    ]);

  const settings: NotificationSettings =
    (settingsData as NotificationSettings | null) ?? {
      store_id: store.id,
      ...DEFAULT_NOTIFICATION_SETTINGS,
      updated_at: new Date().toISOString(),
    };

  const events = (eventsData as StoreEvent[] | null) ?? [];
  const totalImpressions = impressionCount ?? 0;

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard/stores"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              ← Mağazalara dön
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{store.name}</h1>
            <p className="text-sm text-slate-600">
              {store.domain} • {store.timezone} • {store.currency}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-right shadow-sm">
            <p className="text-xs font-medium text-slate-500">Toplam Gösterim</p>
            <p className="text-xl font-bold text-slate-900">{totalImpressions}</p>
            {totalImpressions === 0 && (
              <p className="text-[11px] text-slate-500">Veri bekleniyor</p>
            )}
          </div>
        </div>

        <IntegrationCard
          store={store}
          appBaseUrl={getAppBaseUrl()}
          integrations={listIntegrationMetadata()}
        />

        <NotificationSettingsForm
          storeId={store.id}
          initialSettings={settings}
          isDemoMode={store.integration_status === 'demo'}
        />

        <StoreSettingsForm store={store} />

        <EventsTable
          storeId={store.id}
          events={events}
          isDemoMode={store.integration_status === 'demo'}
        />
      </div>
    </DashboardShell>
  );
}
