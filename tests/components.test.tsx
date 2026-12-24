import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NotificationPreview } from '@/components/dashboard/NotificationPreview';
import { ImpressionAnalyticsCard } from '@/components/dashboard/ImpressionAnalyticsCard';
import { NotificationSettingsForm } from '@/components/dashboard/NotificationSettingsForm';
import { IntegrationCard } from '@/components/dashboard/IntegrationCard';
import { DemoStorefrontWidgetLoader } from '@/components/demo/DemoStorefrontWidgetLoader';
import { StoreManagementTabs } from '@/components/dashboard/StoreManagementTabs';
import { ProductCatalogPool } from '@/components/dashboard/ProductCatalogPool';
import { LicenseStatusCard } from '@/components/dashboard/LicenseStatusCard';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { listIntegrationMetadata } from '@/lib/integrations/registry';
import { Store } from '@/lib/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe('NotificationPreview', () => {
  it('renders masked customer name and demo badge when in demo mode', () => {
    render(<NotificationPreview settings={DEFAULT_NOTIFICATION_SETTINGS} isDemoMode={true} />);

    expect(screen.getByText(/Ayşe K\./)).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
  });

  it('hides preview on mobile viewport when show_on_mobile is false', () => {
    render(
      <NotificationPreview
        settings={{ ...DEFAULT_NOTIFICATION_SETTINGS, show_on_mobile: false }}
        isDemoMode={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Mobil/i }));
    expect(screen.getByText(/Mobilde gösterim kapalı/i)).toBeInTheDocument();
  });

  it('cycles through sample notifications and reflects theme preset', () => {
    render(
      <NotificationPreview
        settings={{
          ...DEFAULT_NOTIFICATION_SETTINGS,
          theme: { ...DEFAULT_NOTIFICATION_SETTINGS.theme, preset: 'compact' },
        }}
        isDemoMode={true}
      />,
    );

    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'compact');
    fireEvent.click(screen.getByRole('button', { name: /Sonraki örnek bildirim/i }));
    expect(screen.getByText(/Mehmet D\./)).toBeInTheDocument();
  });
});

describe('NotificationSettingsForm', () => {
  it('updates live preview immediately when selecting Minimal or Kompakt preset', () => {
    render(
      <NotificationSettingsForm
        storeId="00000000-0000-4000-8000-000000000001"
        initialSettings={{
          store_id: '00000000-0000-4000-8000-000000000001',
          ...DEFAULT_NOTIFICATION_SETTINGS,
          updated_at: '2026-12-24T00:00:00Z',
        }}
        isDemoMode={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Minimal/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'minimal');

    fireEvent.click(screen.getByRole('button', { name: /Kompakt/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'compact');

    fireEvent.click(screen.getByRole('button', { name: /Evrensel \(Cam\)/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'adaptive');

    fireEvent.click(screen.getByRole('button', { name: /Varsayılana Dön/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'modern');

    fireEvent.click(screen.getByRole('button', { name: /Minimal/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'minimal');
    fireEvent.click(screen.getByRole('button', { name: /Değişiklikleri Geri Al/i }));
    expect(screen.getByRole('status')).toHaveAttribute('data-preset', 'modern');

    fireEvent.click(screen.getByRole('button', { name: /Akıllı Ürün Tanıtımları/i }));
    expect(screen.getByLabelText(/Ürün tanıtım metni/i)).toBeInTheDocument();
    expect(screen.getByText(/Öne çıkan ürün: Organik Pamuklu Oversize Sweatshirt/i)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Sessiz saatler/i));
    expect(screen.getByLabelText(/Başlangıç saati/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Bitiş saati/i)).toBeInTheDocument();
  });
});

describe('ProductCatalogPool', () => {
  it('disables sync button when store is not connected to ikas and renders product pool', () => {
    render(
      <ProductCatalogPool
        store={{
          id: '00000000-0000-4000-8000-000000000001',
          owner_id: '00000000-0000-4000-8000-000000000002',
          name: 'Test',
          domain: 'test.com',
          timezone: 'Europe/Istanbul',
          currency: 'TRY',
          integration_provider: 'demo',
          integration_status: 'demo',
          created_at: '2026-12-24T00:00:00Z',
          updated_at: '2026-12-24T00:00:00Z',
        }}
        initialProducts={[
          {
            id: 'prod-1',
            store_id: '00000000-0000-4000-8000-000000000001',
            external_product_id: 'ext-1',
            title: 'Keten Gömlek',
            category: 'Giyim',
            image_url: null,
            product_url: 'https://test.com/keten-gomlek',
            is_promoted: true,
            synced_at: '2026-12-24T12:00:00Z',
            created_at: '2026-12-24T12:00:00Z',
            updated_at: '2026-12-24T12:00:00Z',
          },
        ]}
        ikasOAuthReady={false}
      />,
    );

    expect(screen.getByRole('button', { name: /Ürünleri Senkronize Et/i })).toBeDisabled();
    expect(screen.getByText('Keten Gömlek')).toBeInTheDocument();
    expect(screen.getByText('Tanıtımda')).toBeInTheDocument();
  });
});

describe('ImpressionAnalyticsCard', () => {
  it('renders meaningful empty state when there are no impressions', () => {
    render(
      <ImpressionAnalyticsCard
        impressions={[]}
        totalEvents={4}
        totalImpressions={0}
        timezone="Europe/Istanbul"
        isDemoMode={true}
      />,
    );

    expect(screen.getByText(/Henüz gösterim verisi yok/i)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('switches between 7 and 30 day ranges when impressions exist', () => {
    const nowIso = new Date().toISOString();
    render(
      <ImpressionAnalyticsCard
        impressions={[{ shown_at: nowIso }]}
        totalEvents={5}
        totalImpressions={1}
        timezone="Europe/Istanbul"
        isDemoMode={false}
      />,
    );

    expect(screen.getByText(/Günlük Gösterimler \(7 gün\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Son 30 Gün/i }));
    expect(screen.getByText(/Günlük Gösterimler \(30 gün\)/i)).toBeInTheDocument();
  });
});

describe('IntegrationCard', () => {
  const sampleStore: Store = {
    id: '00000000-0000-4000-8000-000000000001',
    owner_id: '00000000-0000-4000-8000-000000000002',
    name: 'Test Mağaza',
    domain: 'test-magaza.com',
    timezone: 'Europe/Istanbul',
    currency: 'TRY',
    integration_provider: 'none',
    integration_status: 'not_connected',
    created_at: '2026-12-24T00:00:00Z',
    updated_at: '2026-12-24T00:00:00Z',
  };

  it('shows roadmap status for Shopify/WooCommerce and explanatory notice when ikas OAuth is missing', () => {
    render(
      <IntegrationCard
        store={sampleStore}
        appBaseUrl="http://localhost:3000"
        integrations={listIntegrationMetadata()}
        ikasOAuthReady={false}
        justConnected={false}
      />,
    );

    expect(screen.getAllByText(/Yakında \(Aktif Değil\)/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Dış Hesap Anahtarı Bekliyor/i).length).toBeGreaterThanOrEqual(1);
  });
});

describe('DemoStorefrontWidgetLoader', () => {
  it('mounts the real embed script with storeId and renders session reset button', () => {
    const storeId = '00000000-0000-4000-8000-000000000001';
    const { unmount } = render(<DemoStorefrontWidgetLoader storeId={storeId} />);

    const script = document.querySelector(`script[data-store-id="${storeId}"][src*="social-proof.js"]`);
    expect(script).not.toBeNull();
    expect(screen.getByRole('button', { name: /Demo Oturumunu Sıfırla/i })).toBeInTheDocument();

    unmount();
    expect(
      document.querySelector(`script[data-store-id="${storeId}"][src*="social-proof.js"]`),
    ).toBeNull();
  });
});

describe('StoreManagementTabs', () => {
  const sampleStore: Store = {
    id: '00000000-0000-4000-8000-000000000001',
    owner_id: '00000000-0000-4000-8000-000000000002',
    name: 'Test Mağaza',
    domain: 'test-magaza.com',
    timezone: 'Europe/Istanbul',
    currency: 'TRY',
    integration_provider: 'demo',
    integration_status: 'demo',
    created_at: '2026-12-24T00:00:00Z',
    updated_at: '2026-12-24T00:00:00Z',
  };

  it('shows only active tab content and warns when switching away with unsaved changes', () => {
    render(
      <StoreManagementTabs
        store={sampleStore}
        settings={{
          store_id: sampleStore.id,
          ...DEFAULT_NOTIFICATION_SETTINGS,
          updated_at: '2026-12-24T00:00:00Z',
        }}
        events={[]}
        recentImpressions={[]}
        totalEvents={0}
        totalImpressions={0}
        appBaseUrl="http://localhost:3000"
        integrations={listIntegrationMetadata()}
        ikasOAuthReady={false}
        justConnected={false}
        setupMode={false}
      />,
    );

    expect(screen.getByText(/Önerilen Sonraki İşlem/i)).toBeInTheDocument();
    expect(screen.getByText(/Henüz olay kaydı yok/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Kapat$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Bildirim Ayarları/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Bildirim Tasarımı/i }));
    expect(screen.getByText(/Bildirim Ayarları/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Minimal/i }));
    expect(screen.getByText(/Kaydedilmemiş değişiklikler/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Entegrasyon/i }));
    expect(screen.getByText(/Kaydedilmemiş değişiklikleriniz var\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Yine de Geç/i }));
    expect(screen.getByText(/Storefront Embed Kodu/i)).toBeInTheDocument();
  });
});

describe('LicenseStatusCard', () => {
  it('displays pending status, price/duration, and payment info request form', () => {
    render(
      <LicenseStatusCard
        storeId="00000000-0000-4000-8000-000000000001"
        initialLicense={null}
        planConfig={{
          planName: 'Yıllık Standart Lisans',
          priceTry: 4900,
          durationDays: 365,
        }}
      />,
    );

    expect(screen.getByText('Bekliyor')).toBeInTheDocument();
    expect(screen.getByText(/4\.900 TL \/ 365 gün/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ödeme Bilgisi Talep Et/i })).toBeInTheDocument();
  });
});
