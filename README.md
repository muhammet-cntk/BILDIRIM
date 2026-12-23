# Social Proof Sales Notifications

E-ticaret mağazaları için doğrulanabilir mağaza olaylarından sosyal kanıt bildirimleri gösteren SaaS uygulaması.

> **Önemli İlke:** Gerçek bir e-ticaret platformu API bağlantısı ve doğrulanmış webhook imzası olmadan hiçbir veri gerçek satış veya ziyaretçi aktivitesi gibi sunulmaz. Entegrasyon bağlanana kadar örnek veriler yalnızca açıkça etiketlenmiş **Demo Modu** kapsamında gösterilir.

## Özellikler (MVP)

- **Kimlik Doğrulama ve Mağaza Yönetimi:** Supabase Auth ile kayıt/giriş/çıkış, mağaza oluşturma, alan adı, saat dilimi ve para birimi ayarları.
- **Bildirim Ayarları ve Canlı Önizleme:** Konum (sol alt / sağ alt), ilk gecikme, bildirim aralığı, oturum limiti, gösterim süresi, renk teması, ürün görseli, müşteri adı maskeleme (`Ayşe K.`) ve mobil görünürlük ayarları.
- **Olay Modeli:** `order_completed`, `product_added_to_cart`, `product_viewed`, `campaign` olay türleri; `provider`, `demo`, `manual` kaynak ayrımı ve `verified` alanı.
- **Storefront Oynatıcısı (`public/embed/social-proof.js`):** Bağımlılıksız, asenkron yüklenen, klavye/ekran okuyucu uyumlu, oturum boyunca kapatılabilen ve gizli anahtar içermeyen gömülebilir script.
- **Güvenlik ve RLS:** Supabase PostgreSQL üzerinde Row Level Security (RLS), sunucu tarafında Zod doğrulaması, CORS origin doğrulaması, oturum kimliği SHA-256 hashleme ve rate limiting.

## Teknoloji Yığını

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Stil:** Tailwind CSS v4
- **Veritabanı & Auth:** Supabase (PostgreSQL + Auth + RLS)
- **Doğrulama:** Zod
- **Test:** Vitest + Testing Library
- **Kod Kalitesi:** ESLint + Prettier
- **Paket Yöneticisi:** pnpm

## Kurulum ve Çalıştırma

### 1. Bağımlılıkları yükleyin

```bash
pnpm install
```

### 2. Ortam değişkenlerini ayarlayın

`.env.example` dosyasını `.env.local` olarak kopyalayın ve kendi Supabase proje bilgilerinizi girin:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
APP_BASE_URL=http://localhost:3000
```

- `SUPABASE_SERVICE_ROLE_KEY` yalnızca sunucu tarafında (`/api/public/stores/[storeId]/notifications` ve `/api/public/stores/[storeId]/impressions`) kullanılır; kesinlikle tarayıcıya veya embed scriptine gönderilmez.
- `.env*.local` dosyaları `.gitignore` ile korunmaktadır.

### 3. Supabase Veritabanı Migration'ını Uygulayın

[supabase/migrations/0001_initial_schema.sql](supabase/migrations/0001_initial_schema.sql) dosyasını Supabase SQL Editor veya Supabase CLI üzerinden çalıştırın. Bu migration:
- `stores`, `store_events`, `notification_settings`, `notification_impressions` tablolarını,
- `notification_settings` için değer aralığı `CHECK` kısıtlamalarını,
- Sağlayıcı olaylarının tekrar eklenmesini önleyen `(store_id, provider_event_id)` `UNIQUE` indeksini,
- Tüm tablolarda `owner_id = auth.uid()` tabanlı RLS politikalarını oluşturur.

### 4. Geliştirme sunucusunu başlatın

```bash
pnpm dev
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde çalışır.

## Demo Modu Nasıl Çalışır?

- Mağaza oluşturulurken veya mağaza detayındaki **Entegrasyon & Storefront Kurulumu** kartından Demo Modu açılıp kapatılabilir.
- Demo Modu etkinleştirildiğinde `integration_status = 'demo'` olarak kaydedilir ve `source = 'demo'` etiketli örnek olaylar (`store_events`) oluşturulur.
- `selectPublicNotifications` seçicisi Demo Modunda yalnızca `source = 'demo'` olaylarını döndürür; canlı (`connected`) mağazalarda ise yalnızca `source !== 'demo'` ve `verified = true` olaylarını döndürür.
- Hem yönetim paneli önizlemesinde hem de storefront bildirim kartında Demo bildirimleri açıkça **Demo** etiketiyle gösterilir.

## Doğrulama ve Test Komutları

```bash
pnpm typecheck   # TypeScript tip kontrolü
pnpm lint        # ESLint kontrolü
pnpm test        # Vitest birim ve bileşen testleri
pnpm build       # Production build
```

### Son Doğrulama Sonuçları

- `pnpm typecheck`: Başarılı (0 hata)
- `pnpm lint`: Başarılı (0 hata)
- `pnpm test`: 6 test dosyası, 16 testin tamamı başarılı (`mask.test.ts`, `notifications.test.ts`, `validation.test.ts`, `security.test.ts`, `components.test.tsx`, `integrations.test.ts`)
- `pnpm build`: Production derlemesi başarılı

## Platform Entegrasyonları ve Bekleyen Gereksinimler

`lib/integrations/` altında platform adaptör arayüzü (`StoreIntegrationAdapter`) hazırdır. Harici platformlar için resmi API kimlik bilgileri ve webhook imza doğrulaması henüz yapılandırılmadığından bu entegrasyonlar panelde **Bağlı Değil** olarak görünür:

| Platform | Durum | Gerekli Kimlik Bilgileri / Ortam Değişkenleri | Webhook İmza Başlığı |
| --- | --- | --- | --- |
| **Demo Modu** | Hazır (`demo`) | Yok | Yok |
| **Shopify** | Bağlı Değil | `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_WEBHOOK_SECRET` | `X-Shopify-Hmac-Sha256` |
| **WooCommerce** | Bağlı Değil | `WOOCOMMERCE_CONSUMER_KEY`, `WOOCOMMERCE_CONSUMER_SECRET`, `WOOCOMMERCE_WEBHOOK_SECRET` | `X-WC-Webhook-Signature` |
| **ikas** | Bağlı Değil | `IKAS_CLIENT_ID`, `IKAS_CLIENT_SECRET`, `IKAS_WEBHOOK_SECRET` | Resmi API belgesi bekleniyor |
| **Özel Webhook** | Bağlı Değil | `CUSTOM_WEBHOOK_SIGNING_SECRET` | `X-SocialProof-Signature` |

### Dış API Bilgisi Bekleyen / Uygulanmayan Noktalar
- **Canlı Webhook Endpoint'i:** Resmi platform dokümantasyonu ve HMAC imza doğrulaması olmadan sahte webhook uç noktası açılmamıştır.
- **Şifreli Token Saklama:** İleride harici OAuth erişim tokenları veritabanında saklanacaksa, sunucu tarafı KMS / AES-GCM anahtar yönetimi eklendikten sonra şifreli kolon eklenmelidir.
