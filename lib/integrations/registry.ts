import { IntegrationProvider } from '@/lib/types';
import { IntegrationMetadata } from '@/lib/integrations/types';
import { demoIntegrationAdapter } from '@/lib/integrations/demo-adapter';
import { getIkasOAuthConfig } from '@/lib/integrations/ikas/oauth';

const EXTERNAL_PROVIDER_CATALOG: Record<
  Exclude<IntegrationProvider, 'none' | 'demo'>,
  IntegrationMetadata
> = {
  shopify: {
    provider: 'shopify',
    displayName: 'Shopify',
    configured: false,
    summaryTr:
      'Resmi Shopify Admin API ve HMAC webhook imza doğrulaması gerektirir. Henüz aktif değil.',
    requiredCredentials: [
      'SHOPIFY_CLIENT_ID',
      'SHOPIFY_CLIENT_SECRET',
      'SHOPIFY_WEBHOOK_SECRET',
    ],
    webhookSignatureHeader: 'X-Shopify-Hmac-Sha256',
    documentationNoteTr:
      'Gerçek bağlantı için Shopify Partner uygulaması kimlik bilgileri ve OAuth akışı yapılandırılmalıdır.',
  },
  woocommerce: {
    provider: 'woocommerce',
    displayName: 'WooCommerce',
    configured: false,
    summaryTr:
      'WooCommerce REST API anahtarları ve webhook HMAC-SHA256 imza doğrulaması gerektirir. Henüz aktif değil.',
    requiredCredentials: [
      'WOOCOMMERCE_CONSUMER_KEY',
      'WOOCOMMERCE_CONSUMER_SECRET',
      'WOOCOMMERCE_WEBHOOK_SECRET',
    ],
    webhookSignatureHeader: 'X-WC-Webhook-Signature',
    documentationNoteTr:
      'Mağaza sahibi tarafından üretilen okuma yetkili REST API anahtarları ve webhook sırrı gereklidir.',
  },
  ikas: {
    provider: 'ikas',
    displayName: 'ikas',
    configured: false,
    summaryTr:
      'OAuth 2.0 ve HMAC-SHA256 imzalı webhook akışı sunucu tarafında yapılandırılır.',
    requiredCredentials: ['IKAS_CLIENT_ID', 'IKAS_CLIENT_SECRET', 'IKAS_REDIRECT_URI'],
    webhookSignatureHeader: null,
    documentationNoteTr:
      'Webhook imzası, ikas zarfındaki signature alanında IKAS_CLIENT_SECRET ile doğrulanır.',
  },
  custom: {
    provider: 'custom',
    displayName: 'Özel Webhook / API',
    configured: false,
    summaryTr:
      'İmzalı sunucudan sunucuya olay aktarımı için HMAC imza doğrulama sözleşmesi gerektirir.',
    requiredCredentials: ['CUSTOM_WEBHOOK_SIGNING_SECRET'],
    webhookSignatureHeader: 'X-SocialProof-Signature',
    documentationNoteTr:
      'İmza doğrulaması olmadan gelen webhook istekleri gerçek mağaza olayı olarak kabul edilmez.',
  },
};

export function listIntegrationMetadata(): IntegrationMetadata[] {
  return [
    demoIntegrationAdapter.metadata,
    ...Object.values(EXTERNAL_PROVIDER_CATALOG).map((item) =>
      item.provider === 'ikas'
        ? { ...item, configured: getIkasOAuthConfig() !== null }
        : item,
    ),
  ];
}

export function getIntegrationMetadata(provider: IntegrationProvider): IntegrationMetadata {
  if (provider === 'demo') {
    return demoIntegrationAdapter.metadata;
  }
  if (provider === 'none') {
    return {
      provider: 'none',
      displayName: 'Bağlı Değil',
      configured: false,
      summaryTr: 'Henüz bir mağaza entegrasyonu veya demo modu seçilmedi.',
      requiredCredentials: [],
      webhookSignatureHeader: null,
      documentationNoteTr:
        'Test etmek için Demo Modunu etkinleştirebilir veya desteklenen platform gereksinimlerini inceleyebilirsiniz.',
    };
  }
  const meta = EXTERNAL_PROVIDER_CATALOG[provider];
  return provider === 'ikas'
    ? { ...meta, configured: getIkasOAuthConfig() !== null }
    : meta;
}
