import Link from 'next/link';
import { CheckCircle2, Circle } from 'lucide-react';
import { Store } from '@/lib/types';

export type StoreManagementTabId = 'overview' | 'design' | 'integration' | 'analytics' | 'settings';

interface StoreSetupWizardProps {
  store: Store;
  ikasOAuthReady: boolean;
  totalImpressions: number;
  setupMode?: boolean;
  onSelectTab?: (tab: StoreManagementTabId) => void;
}

export function StoreSetupWizard({
  store,
  ikasOAuthReady,
  totalImpressions,
  setupMode = false,
  onSelectTab,
}: StoreSetupWizardProps) {
  const isDataSourceReady =
    store.integration_status === 'connected' || store.integration_status === 'demo';
  const isWidgetVerified = totalImpressions > 0;

  const steps: Array<{
    id: string;
    title: string;
    description: string;
    done: boolean;
    href: string;
    tab?: StoreManagementTabId;
    cta: string;
    isRoute?: boolean;
  }> = [
    {
      id: 'store',
      title: '1. Mağaza Oluşturuldu',
      description: `${store.name} (${store.domain}) panelinize eklendi.`,
      done: true,
      href: '#settings',
      tab: 'settings',
      cta: 'Mağaza bilgileri',
    },
    {
      id: 'platform',
      title: '2. Platform Seçimi',
      description:
        store.integration_status === 'connected'
          ? `Canlı entegrasyon aktif (${store.integration_provider}).`
          : store.integration_status === 'demo'
            ? 'Demo Modu aktif — örnek bildirimlerle test edebilirsiniz.'
            : 'ikas mağazanızı bağlayın veya Demo Modunu açın.',
      done: isDataSourceReady,
      href: '#integration',
      tab: 'integration',
      cta: isDataSourceReady ? 'Durumu gör' : 'Platform seç',
    },
    {
      id: 'widget',
      title: '3. Widget Kurulumu',
      description: isWidgetVerified
        ? 'Storefront üzerinden gösterim kaydı alındı.'
        : 'Embed kodunu mağazanıza ekleyin veya Demo Storefront sayfasında test edin.',
      done: isWidgetVerified,
      href: `/demo-storefront/${store.id}`,
      cta: "Demo Storefront'ta test et",
      isRoute: true,
    },
    {
      id: 'preview',
      title: '4. Tasarım & Önizleme',
      description: 'Hazır görünüm seçin ve masaüstü/mobil önizlemeyi kontrol edin.',
      done: false,
      href: '#notifications',
      tab: 'design',
      cta: 'Önizlemeye git',
    },
  ];

  return (
    <section
      aria-label="Mağaza Kurulum Adımları"
      className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">
            {setupMode ? 'Mağazanız Hazır — Kurulum Adımları' : 'Kurulum Kontrol Listesi'}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            İlk bildiriminizi mağazanızda göstermek için aşağıdaki adımları takip edin.
          </p>
        </div>
        <span
          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
            store.integration_status === 'connected'
              ? 'bg-emerald-50 text-emerald-800'
              : store.integration_status === 'demo'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-neutral-100 text-neutral-700'
          }`}
        >
          {store.integration_status === 'connected'
            ? 'Canlı Veri Modu'
            : store.integration_status === 'demo'
              ? 'Demo Modu'
              : 'Kurulum Bekliyor'}
        </span>
      </div>

      {store.integration_status === 'not_connected' && !ikasOAuthReady && (
        <div
          role="status"
          className="mt-3 rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950"
        >
          <strong className="font-semibold">Dış Hesap Bilgisi Bekleniyor:</strong> ikas OAuth
          uygulama anahtarları (<code>IKAS_CLIENT_ID</code>, <code>IKAS_CLIENT_SECRET</code>,{' '}
          <code>IKAS_REDIRECT_URI</code>) henüz sunucuda tanımlı değil. Bu arada{' '}
          <strong className="font-semibold">Demo Modu</strong> ile widget kurulumunu ve bildirim
          tasarımını test edebilirsiniz.
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <div
            key={step.id}
            className="flex flex-col justify-between rounded-md border border-neutral-200/80 bg-neutral-50/50 p-3.5"
          >
            <div>
              <div className="flex items-start gap-2">
                {step.done ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75] text-teal-700"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75] text-neutral-400"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <h3 className="text-xs font-semibold text-neutral-900">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    {step.description}
                  </p>
                </div>
              </div>
            </div>
            {step.isRoute ? (
              <Link
                href={step.href}
                className="mt-3 inline-block text-xs font-medium text-teal-700 transition hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {step.cta} →
              </Link>
            ) : onSelectTab && step.tab ? (
              <button
                type="button"
                onClick={() => onSelectTab(step.tab!)}
                className="mt-3 inline-block text-left text-xs font-medium text-teal-700 transition hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {step.cta} →
              </button>
            ) : (
              <a
                href={step.href}
                className="mt-3 inline-block text-xs font-medium text-teal-700 transition hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {step.cta} →
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
