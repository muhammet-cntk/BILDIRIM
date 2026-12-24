# Platform Entegrasyon Yol Haritası

Bu belge, Instantly sosyal kanıt bildirim SaaS ürününün e-ticaret platformu entegrasyon önceliklerini ve gereksinimlerini özetler.

## 1. Öncelikli Hedef: ikas (İlk Gerçek Mağaza Deneyimi)

- **Durum:** OAuth 2.0 yetkilendirme (`/api/integrations/ikas/connect`, `/api/integrations/ikas/callback`) ve webhook imzası doğrulama (`/api/webhooks/ikas`) altyapısı hazır.
- **Dış Bağımlılıklar:** `IKAS_CLIENT_ID`, `IKAS_CLIENT_SECRET`, `IKAS_REDIRECT_URI` ve sunucu şifreleme anahtarı (`INTEGRATION_TOKEN_ENCRYPTION_KEY`) ile ilk canlı ikas partner uygulaması doğrulaması.
- **İlk Müşteri Deneyimi Kapsamı:**
  - Tek tıkla ikas OAuth bağlantısı
  - Gerçek zamanlı `order_completed` webhook olaylarının doğrulanıp `store_events` tablosuna işlenmesi
  - Storefront script kurulumu ve demo/canlı veri ayrımı

## 2. Sonraki Platform: Shopify

- **Durum:** Henüz aktif değil (panelde "Yakında" olarak işaretli).
- **Ürün & Teknik Gereksinimler:**
  - Shopify Partner uygulaması ve OAuth 2.0 akışı (`SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`)
  - `orders/create` webhook aboneliği ve `X-Shopify-Hmac-Sha256` imza doğrulaması (`SHOPIFY_WEBHOOK_SECRET`)
  - Shopify mağaza alan adı (`*.myshopify.com`) ve özel alan adı CORS eşleştirmesi
  - Storefront Theme App Extension veya ScriptTag kurulum rehberi

## 3. Sonraki Platform: WooCommerce

- **Durum:** Henüz aktif değil (panelde "Yakında" olarak işaretli).
- **Ürün & Teknik Gereksinimler:**
  - WooCommerce REST API okuma anahtarları (`WOOCOMMERCE_CONSUMER_KEY`, `WOOCOMMERCE_CONSUMER_SECRET`) için şifreli saklama akışı
  - `order.created` / `order.completed` webhook kaydı ve `X-WC-Webhook-Signature` HMAC-SHA256 doğrulaması (`WOOCOMMERCE_WEBHOOK_SECRET`)
  - WordPress/WooCommerce eklenti veya `wp_footer` snippet kurulum rehberi

## 4. Özel Webhook / API

- **Durum:** Henüz aktif değil (panelde "Yakında" olarak işaretli).
- **Ürün & Teknik Gereksinimler:**
  - Mağaza bazlı imzalama sırrı (`CUSTOM_WEBHOOK_SIGNING_SECRET`) üretimi ve rotasyonu
  - `X-SocialProof-Signature` HMAC-SHA256 doğrulama sözleşmesi ve replay koruması
