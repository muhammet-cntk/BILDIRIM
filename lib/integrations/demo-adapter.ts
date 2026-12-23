import { EventType } from '@/lib/types';
import { NormalizedExternalEvent, StoreIntegrationAdapter } from '@/lib/integrations/types';

export const demoIntegrationAdapter: StoreIntegrationAdapter = {
  metadata: {
    provider: 'demo',
    displayName: 'Demo Modu (Örnek Veri)',
    configured: true,
    summaryTr:
      'Gerçek mağaza entegrasyonu bağlanana kadar önizleme ve test amacıyla açıkça etiketlenmiş örnek olaylar üretir.',
    requiredCredentials: [],
    webhookSignatureHeader: null,
    documentationNoteTr:
      'Demo verileri gerçek müşteri veya satış verisi değildir ve storefront üzerinde demo etiketiyle ayrıştırılır.',
  },
  async verifyWebhookSignature() {
    return false;
  },
  async parseWebhookEvent() {
    return null;
  },
};

export function createDemoEventsForStore(): Array<{
  event_type: EventType;
  source: 'demo';
  verified: boolean;
  occurred_at: string;
  payload: NormalizedExternalEvent['payload'];
}> {
  const now = Date.now();

  return [
    {
      event_type: 'order_completed',
      source: 'demo',
      verified: true,
      occurred_at: new Date(now - 3 * 60_000).toISOString(),
      payload: {
        customerName: 'Ayşe Kaya',
        city: 'İstanbul',
        productTitle: 'Organik Pamuklu Oversize Sweatshirt',
        priceText: '1.290 TL',
      },
    },
    {
      event_type: 'product_added_to_cart',
      source: 'demo',
      verified: true,
      occurred_at: new Date(now - 9 * 60_000).toISOString(),
      payload: {
        customerName: 'Mehmet Demir',
        city: 'Ankara',
        productTitle: 'Seramik Kahve Demleme Seti',
      },
    },
    {
      event_type: 'product_viewed',
      source: 'demo',
      verified: true,
      occurred_at: new Date(now - 14 * 60_000).toISOString(),
      payload: {
        customerName: 'Zeynep Arslan',
        city: 'İzmir',
        productTitle: 'Minimalist Deri Sırt Çantası',
      },
    },
    {
      event_type: 'campaign',
      source: 'demo',
      verified: true,
      occurred_at: new Date(now - 25 * 60_000).toISOString(),
      payload: {
        campaignTitle: 'Demo Kampanya: 1.500 TL üzeri ücretsiz kargo',
        campaignSubtitle: 'Yalnızca demo önizleme amaçlı örnek duyuru',
      },
    },
  ];
}
