'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CheckCircle2,
  LayoutDashboard,
  Palette,
  Plug,
  Settings,
} from 'lucide-react';
import { aggregateDailyImpressions, ImpressionRecord } from '@/lib/analytics/impressions';
import { extractApiErrorMessage } from '@/lib/http';
import { INTEGRATION_STATUS_BADGES } from '@/lib/integrations/status';
import {
  getEffectiveLicenseStatus,
  getLicensePlanConfig,
  LICENSE_STATUS_BADGES,
  LicensePlanConfig,
} from '@/lib/licensing/config';
import { IntegrationMetadata } from '@/lib/integrations/types';
import { getNotificationPreset } from '@/lib/notifications/presets';
import { formatRelativeTimeTr } from '@/lib/notifications/transform';
import {
  NotificationSettings,
  Store,
  StoreEvent,
  StoreLicense,
  StoreProduct,
} from '@/lib/types';
import { useRouter } from 'next/navigation';
import { EventsTable } from '@/components/dashboard/EventsTable';
import { ImpressionAnalyticsCard } from '@/components/dashboard/ImpressionAnalyticsCard';
import { IntegrationCard } from '@/components/dashboard/IntegrationCard';
import { LicenseStatusCard } from '@/components/dashboard/LicenseStatusCard';
import { NotificationSettingsForm } from '@/components/dashboard/NotificationSettingsForm';
import { ProductCatalogPool } from '@/components/dashboard/ProductCatalogPool';
import { StoreSettingsForm } from '@/components/dashboard/StoreSettingsForm';
import {
  StoreManagementTabId,
  StoreSetupWizard,
} from '@/components/dashboard/StoreSetupWizard';

interface StoreManagementTabsProps {
  store: Store;
  settings: NotificationSettings;
  events: StoreEvent[];
  products?: StoreProduct[];
  license?: StoreLicense | null;
  licensePlanConfig?: LicensePlanConfig;
  recentImpressions: ImpressionRecord[];
  totalEvents: number;
  totalImpressions: number;
  appBaseUrl: string;
  integrations: IntegrationMetadata[];
  ikasOAuthReady: boolean;
  justConnected: boolean;
  setupMode: boolean;
  initialTab?: StoreManagementTabId;
}

const TABS: Array<{
  id: StoreManagementTabId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'design', label: 'Bildirim Tasarımı', icon: Palette },
  { id: 'integration', label: 'Entegrasyon', icon: Plug },
  { id: 'analytics', label: 'Analitik', icon: BarChart3 },
  { id: 'settings', label: 'Mağaza Ayarları', icon: Settings },
];

function resolveTabFromHash(hash: string): StoreManagementTabId | null {
  switch (hash.replace('#', '')) {
    case 'notifications':
    case 'design':
      return 'design';
    case 'integration':
      return 'integration';
    case 'analytics':
    case 'events':
      return 'analytics';
    case 'settings':
      return 'settings';
    case 'overview':
      return 'overview';
    default:
      return null;
  }
}

export function StoreManagementTabs({
  store,
  settings,
  events,
  products = [],
  license = null,
  licensePlanConfig,
  recentImpressions,
  totalEvents,
  totalImpressions,
  appBaseUrl,
  integrations,
  ikasOAuthReady,
  justConnected,
  setupMode,
  initialTab,
}: StoreManagementTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<StoreManagementTabId>(
    initialTab ?? (justConnected ? 'integration' : 'overview'),
  );
  const [enabledOverride, setEnabledOverride] = useState<{
    base: boolean;
    value: boolean;
  } | null>(null);
  const [togglingEnabled, setTogglingEnabled] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [designDirty, setDesignDirty] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<StoreManagementTabId | null>(null);

  const notificationsEnabled =
    enabledOverride && enabledOverride.base === settings.enabled
      ? enabledOverride.value
      : settings.enabled;

  useEffect(() => {
    function handleHashChange() {
      const fromHash = resolveTabFromHash(window.location.hash);
      if (fromHash) {
        setActiveTab(fromHash);
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  async function handleQuickToggleNotifications() {
    setTogglingEnabled(true);
    setToggleError(null);
    const nextEnabled = !notificationsEnabled;

    try {
      const response = await fetch(`/api/stores/${store.id}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextEnabled,
          notification_mode: settings.notification_mode ?? 'orders_only',
          promotion_template:
            settings.promotion_template ?? 'Öne çıkan ürün: {productName}',
          event_types: settings.event_types,
          position: settings.position,
          initial_delay_seconds: settings.initial_delay_seconds,
          interval_seconds: settings.interval_seconds,
          max_per_session: settings.max_per_session,
          display_duration_seconds: settings.display_duration_seconds,
          show_product_image: settings.show_product_image,
          mask_customer_name: settings.mask_customer_name,
          show_on_mobile: settings.show_on_mobile,
          theme: {
            ...settings.theme,
            preset: getNotificationPreset(settings.theme.preset),
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setToggleError(
          extractApiErrorMessage(data, 'Bildirim durumu güncellenemedi.'),
        );
        return;
      }
      setEnabledOverride({ base: settings.enabled, value: nextEnabled });
      router.refresh();
    } catch {
      setToggleError('Sunucu ile bağlantı kurulurken hata oluştu.');
    } finally {
      setTogglingEnabled(false);
    }
  }

  const last7DaysImpressions = useMemo(
    () => aggregateDailyImpressions(recentImpressions, 7, store.timezone).totalInPeriod,
    [recentImpressions, store.timezone],
  );

  const badge =
    INTEGRATION_STATUS_BADGES[store.integration_status] ??
    INTEGRATION_STATUS_BADGES.not_connected;

  const isDataSourceReady =
    store.integration_status === 'connected' || store.integration_status === 'demo';
  const completedSteps =
    1 + (isDataSourceReady ? 1 : 0) + (totalImpressions > 0 ? 1 : 0);

  const currentTabDirty =
    (activeTab === 'design' && designDirty) ||
    (activeTab === 'settings' && settingsDirty);

  function requestTabChange(nextTab: StoreManagementTabId) {
    if (nextTab === activeTab) return;
    if (currentTabDirty) {
      setPendingTab(nextTab);
      return;
    }
    setPendingTab(null);
    setActiveTab(nextTab);
  }

  function confirmTabChange() {
    if (!pendingTab) return;
    if (activeTab === 'design') setDesignDirty(false);
    if (activeTab === 'settings') setSettingsDirty(false);
    setActiveTab(pendingTab);
    setPendingTab(null);
  }

  const latestEvent = events[0] ?? null;
  const latestEventText = latestEvent
    ? `Son olay: ${formatRelativeTimeTr(latestEvent.occurred_at)}`
    : 'Henüz olay kaydı yok';

  const nextAction = !isDataSourceReady
    ? {
        title: 'Veri kaynağını seçin',
        description:
          'Mağazanız henüz bağlı değil. Demo Modunu açarak hemen test edebilir veya ikas bağlantısı yapabilirsiniz.',
        cta: 'Entegrasyon sekmesine git',
        onClick: () => requestTabChange('integration'),
      }
    : totalImpressions === 0
      ? {
          title: 'Widget kurulumunu test edin',
          description:
            'Bildirimlerin mağazanızda nasıl göründüğünü Demo Storefront sayfasında doğrulayın ve ilk gösterimi kaydedin.',
          cta: "Demo Storefront'u Aç",
          href: `/demo-storefront/${store.id}`,
        }
      : !notificationsEnabled
        ? {
            title: 'Bildirimleri aktifleştirin',
            description:
              'Bildirim gösterimi şu anda kapalı. Ziyaretçilerin görebilmesi için bildirimleri açın.',
            cta: 'Bildirim Tasarımına Git',
            onClick: () => requestTabChange('design'),
          }
        : {
            title: 'Tasarım ve performansı takip edin',
            description:
              'Widget aktif ve gösterim kaydediyor. Görünümü özelleştirebilir veya günlük analitiği inceleyebilirsiniz.',
            cta: 'Analitiği Görüntüle',
            onClick: () => requestTabChange('analytics'),
          };

  return (
    <div className="space-y-6">
      <nav
        aria-label="Mağaza yönetim sekmeleri"
        className="overflow-x-auto border-b border-neutral-200/80"
      >
        <div role="tablist" className="flex min-w-max gap-5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            const hasDirty =
              (tab.id === 'design' && designDirty) ||
              (tab.id === 'settings' && settingsDirty);

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => requestTabChange(tab.id)}
                className={`-mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-1 py-2.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  selected
                    ? 'border-teal-700 text-neutral-900'
                    : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span>{tab.label}</span>
                {hasDirty && (
                  <span
                    title="Kaydedilmemiş değişiklikler var"
                    aria-label="Kaydedilmemiş değişiklikler"
                    className="h-1.5 w-1.5 rounded-full bg-amber-500"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {pendingTab && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950"
        >
          <p>
            <strong className="font-semibold">Kaydedilmemiş değişiklikleriniz var.</strong> Sekme
            değiştirirseniz bu sekmedeki kaydedilmemiş değişiklikler kaybolacaktır.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingTab(null)}
              className="rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Sekmede Kal
            </button>
            <button
              type="button"
              onClick={confirmTabChange}
              className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Yine de Geç
            </button>
          </div>
        </div>
      )}

      {activeTab === 'overview' && (
        <div
          role="tabpanel"
          id="panel-overview"
          aria-labelledby="tab-overview"
          className="space-y-6"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <p className="text-xs font-medium text-neutral-500">Bağlantı Durumu</p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${badge.className}`}
                >
                  {badge.label}
                </span>
              </div>
              <p
                title={
                  latestEvent
                    ? new Date(latestEvent.occurred_at).toLocaleString('tr-TR')
                    : undefined
                }
                className="mt-2 truncate text-xs text-neutral-500"
              >
                {latestEventText}
              </p>
            </div>

            <div className="rounded-lg border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-neutral-500">Bildirim Durumu</p>
                <button
                  type="button"
                  disabled={togglingEnabled}
                  onClick={handleQuickToggleNotifications}
                  className="rounded border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {togglingEnabled
                    ? 'Güncelleniyor...'
                    : notificationsEnabled
                      ? 'Kapat'
                      : 'Aç'}
                </button>
              </div>
              <p className="mt-1.5 text-xl font-semibold tracking-tight text-neutral-900">
                {notificationsEnabled ? 'Aktif' : 'Kapalı'}
              </p>
              {toggleError ? (
                <p role="alert" className="mt-1.5 text-[11px] text-red-700">
                  {toggleError}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => requestTabChange('design')}
                  className="mt-1.5 text-xs font-medium text-teal-700 transition hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  Tasarımı düzenle →
                </button>
              )}
            </div>

            <div className="rounded-lg border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <p className="text-xs font-medium text-neutral-500">Son 7 Gün Gösterimi</p>
              <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
                {last7DaysImpressions}
              </p>
              <p className="mt-1.5 text-xs text-neutral-500">
                Toplam: {totalImpressions} gösterim
              </p>
            </div>

            <div className="rounded-lg border border-neutral-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <p className="text-xs font-medium text-neutral-500">Lisans &amp; Kurulum</p>
              <div className="mt-1.5 flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 stroke-[1.75] text-teal-700"
                  aria-hidden="true"
                />
                <span className="text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
                  {completedSteps} / 3
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                    LICENSE_STATUS_BADGES[getEffectiveLicenseStatus(license)].className
                  }`}
                >
                  {LICENSE_STATUS_BADGES[getEffectiveLicenseStatus(license)].label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => requestTabChange('settings')}
                className="mt-1.5 text-xs font-medium text-teal-700 transition hover:text-teal-800 hover:underline"
              >
                Lisans detayları →
              </button>
            </div>
          </div>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="max-w-2xl">
              <p className="text-[11px] font-medium uppercase tracking-wider text-teal-700">
                Önerilen Sonraki İşlem
              </p>
              <h2 className="mt-1 text-sm font-semibold text-neutral-900">
                {nextAction.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                {nextAction.description}
              </p>
            </div>
            {'href' in nextAction && nextAction.href ? (
              <Link
                href={nextAction.href}
                className="inline-flex shrink-0 items-center justify-center rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {nextAction.cta} →
              </Link>
            ) : (
              <button
                type="button"
                onClick={nextAction.onClick}
                className="inline-flex shrink-0 items-center justify-center rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {nextAction.cta} →
              </button>
            )}
          </section>

          <StoreSetupWizard
            store={store}
            ikasOAuthReady={ikasOAuthReady}
            totalImpressions={totalImpressions}
            setupMode={setupMode}
            onSelectTab={requestTabChange}
          />
        </div>
      )}

      {activeTab === 'design' && (
        <div
          role="tabpanel"
          id="panel-design"
          aria-labelledby="tab-design"
          className="space-y-6"
        >
          <NotificationSettingsForm
            storeId={store.id}
            initialSettings={settings}
            isDemoMode={store.integration_status === 'demo'}
            storeTimezone={store.timezone}
            events={events}
            products={products}
            onDirtyChange={setDesignDirty}
          />
          <ProductCatalogPool
            store={store}
            initialProducts={products}
            ikasOAuthReady={ikasOAuthReady}
          />
        </div>
      )}

      {activeTab === 'integration' && (
        <div role="tabpanel" id="panel-integration" aria-labelledby="tab-integration">
          <IntegrationCard
            store={store}
            appBaseUrl={appBaseUrl}
            integrations={integrations}
            ikasOAuthReady={ikasOAuthReady}
            justConnected={justConnected}
            totalImpressions={totalImpressions}
          />
        </div>
      )}

      {activeTab === 'analytics' && (
        <div
          role="tabpanel"
          id="panel-analytics"
          aria-labelledby="tab-analytics"
          className="space-y-6"
        >
          <ImpressionAnalyticsCard
            impressions={recentImpressions}
            totalEvents={totalEvents}
            totalImpressions={totalImpressions}
            timezone={store.timezone}
            isDemoMode={store.integration_status === 'demo'}
          />
          <EventsTable
            storeId={store.id}
            events={events}
            isDemoMode={store.integration_status === 'demo'}
          />
        </div>
      )}

      {activeTab === 'settings' && (
        <div
          role="tabpanel"
          id="panel-settings"
          aria-labelledby="tab-settings"
          className="space-y-6"
        >
          <LicenseStatusCard
            storeId={store.id}
            initialLicense={license}
            planConfig={
              licensePlanConfig ??
              getLicensePlanConfig()
            }
          />
          <StoreSettingsForm store={store} onDirtyChange={setSettingsDirty} />
        </div>
      )}
    </div>
  );
}
