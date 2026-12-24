'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Moon,
  ShoppingBag,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import {
  DEFAULT_ORDER_TEMPLATE,
  NotificationSettingsInput,
} from '@/lib/validation/settings';
import { PublicNotificationItem, StoreEvent, StoreProduct } from '@/lib/types';
import { maskCustomerName } from '@/lib/notifications/mask';
import { getNotificationPreset } from '@/lib/notifications/presets';
import { matchesKeywordFilter } from '@/lib/notifications/selector';
import {
  formatOrderText,
  formatPromotionText,
  transformEventToPublicNotification,
  transformProductToPublicNotification,
} from '@/lib/notifications/transform';

interface NotificationPreviewProps {
  settings: NotificationSettingsInput;
  isDemoMode: boolean;
  events?: StoreEvent[];
  products?: StoreProduct[];
}

interface PreviewSample {
  id: string;
  actorName: string;
  city: string | null;
  productTitle: string;
  actionLabel: string;
  relativeTime: string;
  isDemo: boolean;
  isRealEvent: boolean;
}

function buildFallbackSamples(
  settings: Pick<
    NotificationSettingsInput,
    'mask_customer_name' | 'show_city' | 'order_template'
  >,
  isDemoMode: boolean,
): PreviewSample[] {
  const actor1 = settings.mask_customer_name ? maskCustomerName('Ayşe Kaya') : 'Ayşe Kaya';
  const actor2 = settings.mask_customer_name ? maskCustomerName('Mehmet Demir') : 'Mehmet Demir';
  const actor3 = settings.mask_customer_name ? maskCustomerName('Zeynep Yılmaz') : 'Zeynep Yılmaz';
  const showCity = settings.show_city ?? true;
  const customOrderTemplate = settings.order_template?.trim();
  const hasCustomOrder =
    Boolean(customOrderTemplate) && customOrderTemplate !== DEFAULT_ORDER_TEMPLATE;

  return [
    {
      id: 'sample-order',
      actorName: hasCustomOrder
        ? formatOrderText(customOrderTemplate, {
            customerName: actor1,
            city: showCity ? 'İstanbul' : null,
            productName: 'Organik Pamuklu Oversize Sweatshirt',
          })
        : actor1,
      city: showCity ? 'İstanbul' : null,
      productTitle: 'Organik Pamuklu Oversize Sweatshirt',
      actionLabel: 'Satın alındı',
      relativeTime: '3 dakika önce',
      isDemo: isDemoMode,
      isRealEvent: false,
    },
    {
      id: 'sample-cart',
      actorName: actor2,
      city: showCity ? 'Ankara' : null,
      productTitle: 'Keten Rahat Kesim Gömlek',
      actionLabel: 'Sepete eklendi',
      relativeTime: '7 dakika önce',
      isDemo: isDemoMode,
      isRealEvent: false,
    },
    {
      id: 'sample-view',
      actorName: actor3,
      city: showCity ? 'İzmir' : null,
      productTitle: 'El Yapımı Deri Kartlık',
      actionLabel: 'İnceleniyor',
      relativeTime: '1 dakika önce',
      isDemo: isDemoMode,
      isRealEvent: false,
    },
    {
      id: 'sample-campaign',
      actorName: 'Bugüne Özel Ücretsiz Kargo',
      city: null,
      productTitle: '750 TL ve üzeri tüm siparişlerde geçerli',
      actionLabel: 'Kampanya',
      relativeTime: 'az önce',
      isDemo: isDemoMode,
      isRealEvent: false,
    },
  ];
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return hex;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function NotificationPreview({
  settings,
  isDemoMode,
  events = [],
  products = [],
}: NotificationPreviewProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [backdrop, setBackdrop] = useState<'light' | 'dark'>('light');
  const [dismissed, setDismissed] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);

  const preset = getNotificationPreset(settings.theme.preset);
  const isAdaptive = preset === 'adaptive';
  const hiddenOnMobile = viewport === 'mobile' && !settings.show_on_mobile;
  const isRight = settings.position === 'bottom_right';

  const samples = useMemo<PreviewSample[]>(() => {
    const mode = settings.notification_mode ?? 'orders_only';
    const promoted = products.filter(
      (p) =>
        p.is_promoted &&
        matchesKeywordFilter([p.title, p.category], settings.keyword_filter),
    );

    const buildPromotionSamples = (): PreviewSample[] => {
      if (promoted.length > 0) {
        return promoted.slice(0, 6).map((prod) => {
          const item = transformProductToPublicNotification(
            prod,
            {
              show_product_image: settings.show_product_image,
              promotion_template: settings.promotion_template,
            },
            isDemoMode,
          );
          return {
            id: item.id,
            actorName: item.actorName || item.headline,
            city: null,
            productTitle: item.productTitle || prod.title,
            actionLabel: item.actionLabel || 'Öne çıkan ürün',
            relativeTime: item.relativeTime || 'Katalog ürünü',
            isDemo: isDemoMode,
            isRealEvent: !isDemoMode,
          };
        });
      }

      return [
        {
          id: 'sample-promo-1',
          actorName: formatPromotionText(
            settings.promotion_template,
            'Organik Pamuklu Oversize Sweatshirt',
            'Yeni Sezon',
          ),
          city: null,
          productTitle: 'Yeni Sezon · Mağaza kataloğu',
          actionLabel: 'Öne çıkan ürün',
          relativeTime: 'Katalog ürünü',
          isDemo: isDemoMode,
          isRealEvent: false,
        },
      ];
    };

    if (mode === 'smart_promotions') {
      return buildPromotionSamples();
    }

    const allowed = new Set(settings.event_types);
    const matchingEvents = events.filter((ev) => {
      if (!allowed.has(ev.event_type)) return false;
      if (isDemoMode) {
        if (ev.source !== 'demo') return false;
      } else {
        if (ev.source === 'demo' || !ev.verified) return false;
      }
      return matchesKeywordFilter(
        [ev.payload?.productTitle, ev.payload?.campaignTitle],
        settings.keyword_filter,
      );
    });

    if (matchingEvents.length > 0) {
      const eventSamples = matchingEvents.slice(0, 6).map((ev) => {
        const item: PublicNotificationItem = transformEventToPublicNotification(ev, {
          mask_customer_name: settings.mask_customer_name,
          show_product_image: settings.show_product_image,
          show_city: settings.show_city,
          order_template: settings.order_template,
        });
        return {
          id: item.id,
          actorName: item.actorName || item.headline,
          city: item.city ?? null,
          productTitle: item.productTitle || item.subtext,
          actionLabel: item.actionLabel || 'Satın alındı',
          relativeTime: item.relativeTime || 'az önce',
          isDemo: item.isDemo,
          isRealEvent: !item.isDemo,
        };
      });

      if (mode === 'hybrid' && promoted.length > 0) {
        return [...eventSamples, ...buildPromotionSamples()].slice(0, 6);
      }

      return eventSamples;
    }

    if (mode === 'hybrid' && promoted.length > 0) {
      return buildPromotionSamples();
    }

    return buildFallbackSamples(settings, isDemoMode);
  }, [
    events,
    products,
    isDemoMode,
    settings,
  ]);

  const activeSample = samples[sampleIndex % samples.length] ?? samples[0];

  const cardWidthClass =
    viewport === 'mobile'
      ? 'w-[calc(100%-24px)]'
      : preset === 'compact'
        ? 'w-[316px] max-w-[calc(100%-24px)]'
        : preset === 'minimal'
          ? 'w-[348px] max-w-[calc(100%-24px)]'
          : 'w-[364px] max-w-[calc(100%-24px)]';

  const cardPaddingClass =
    preset === 'compact' ? 'px-3 py-2.5' : preset === 'minimal' ? 'px-3.5 py-3' : 'px-3.5 py-3';

  const cardShadowClass =
    preset === 'minimal'
      ? 'shadow-sm'
      : 'shadow-[0_14px_34px_-10px_rgba(0,0,0,0.45)]';

  const imageSizeClass =
    preset === 'compact' ? 'h-11 w-11' : preset === 'minimal' ? 'h-12 w-12' : 'h-14 w-14';

  return (
    <section
      aria-label="Canlı Bildirim Önizlemesi"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">Canlı Önizleme</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isDemoMode
                  ? 'bg-amber-100 text-amber-900'
                  : activeSample.isRealEvent
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {isDemoMode
                ? 'Demo Verisi'
                : activeSample.isRealEvent
                  ? 'Gerçek Veri'
                  : 'Örnek Önizleme'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Ziyaretçilerin mağazanızda göreceği bildirim kartı örneği.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setBackdrop('light')}
              aria-label="Açık arka plan önizlemesi"
              title="Açık arka plan"
              className={`rounded-md p-1 text-xs ${
                backdrop === 'light'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setBackdrop('dark')}
              aria-label="Koyu arka plan önizlemesi"
              title="Koyu arka plan"
              className={`rounded-md p-1 text-xs ${
                backdrop === 'dark'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewport === 'desktop'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Masaüstü</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewport === 'mobile'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mobil</span>
            </button>
          </div>
        </div>
      </div>

      <div
        className={`relative mx-auto overflow-hidden rounded-lg border p-3.5 transition-colors ${
          backdrop === 'dark'
            ? 'border-neutral-800 bg-neutral-950 text-neutral-300'
            : 'border-neutral-200 bg-neutral-100 text-neutral-700'
        } ${viewport === 'mobile' ? 'h-72 max-w-[320px]' : 'h-72 w-full'}`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none select-none space-y-3 ${
            backdrop === 'dark' ? 'opacity-50' : 'opacity-70'
          }`}
        >
          <div
            className={`flex items-center justify-between rounded-md border px-3 py-2 ${
              backdrop === 'dark'
                ? 'border-neutral-800 bg-neutral-900'
                : 'border-neutral-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  backdrop === 'dark' ? 'bg-neutral-600' : 'bg-neutral-300'
                }`}
              />
              <span
                className={`h-2 w-16 rounded ${
                  backdrop === 'dark' ? 'bg-neutral-700' : 'bg-neutral-200'
                }`}
              />
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-8 rounded ${
                  backdrop === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'
                }`}
              />
              <span
                className={`h-2 w-8 rounded ${
                  backdrop === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'
                }`}
              />
            </div>
          </div>

          <div
            className={`grid gap-3 rounded-md border p-3 ${
              viewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'
            } ${
              backdrop === 'dark'
                ? 'border-neutral-800 bg-neutral-900'
                : 'border-neutral-200 bg-white'
            }`}
          >
            <div
              className={`rounded ${
                viewport === 'mobile' ? 'h-20' : 'col-span-5 h-28'
              } ${backdrop === 'dark' ? 'bg-neutral-800' : 'bg-neutral-100'}`}
            />
            <div
              className={`space-y-2 ${viewport === 'mobile' ? '' : 'col-span-7'}`}
            >
              <div
                className={`h-2.5 w-3/4 rounded ${
                  backdrop === 'dark' ? 'bg-neutral-700' : 'bg-neutral-200'
                }`}
              />
              <div
                className={`h-2 w-1/3 rounded ${
                  backdrop === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'
                }`}
              />
              <div
                className={`h-2 w-full rounded ${
                  backdrop === 'dark' ? 'bg-neutral-800' : 'bg-neutral-100'
                }`}
              />
              <div
                className={`mt-2 h-6 w-24 rounded-md ${
                  backdrop === 'dark' ? 'bg-neutral-700' : 'bg-neutral-800'
                }`}
              />
            </div>
          </div>
        </div>

        {!settings.enabled ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/5 p-4 text-center">
            <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
              Bildirimler şu anda kapalı.
            </span>
          </div>
        ) : hiddenOnMobile ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/5 p-4 text-center">
            <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
              Mobilde gösterim kapalı.
            </span>
          </div>
        ) : dismissed ? (
          <div className={`absolute bottom-3 ${isRight ? 'right-3' : 'left-3'}`}>
            <button
              type="button"
              onClick={() => setDismissed(false)}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-teal-700 shadow-sm hover:bg-slate-50"
            >
              Önizlemeyi yeniden göster
            </button>
          </div>
        ) : (
          <div
            role="status"
            aria-live="polite"
            data-preset={preset}
            style={{
              backgroundColor: isAdaptive
                ? hexToRgba(settings.theme.backgroundColor, 0.84)
                : settings.theme.backgroundColor,
              color: settings.theme.textColor,
              borderColor: isAdaptive
                ? 'rgba(255, 255, 255, 0.16)'
                : settings.theme.borderColor,
              borderRadius: `${settings.theme.borderRadius}px`,
              backdropFilter: isAdaptive ? 'blur(14px) saturate(160%)' : undefined,
              WebkitBackdropFilter: isAdaptive ? 'blur(14px) saturate(160%)' : undefined,
              boxShadow: isAdaptive
                ? '0 0 0 1px rgba(0, 0, 0, 0.25), 0 16px 38px -10px rgba(0, 0, 0, 0.45)'
                : undefined,
            }}
            className={`absolute bottom-3 overflow-hidden border transition-all ${cardWidthClass} ${cardShadowClass} ${
              isRight ? 'right-3' : 'left-3'
            }`}
          >
            <div className={`flex items-center gap-3 ${cardPaddingClass}`}>
              {settings.show_product_image && (
                <div className="relative shrink-0">
                  <div
                    aria-hidden="true"
                    style={{ borderColor: settings.theme.borderColor }}
                    className={`flex items-center justify-center rounded-xl border bg-slate-500/10 ${imageSizeClass}`}
                  >
                    <ShoppingBag className="h-5 w-5 opacity-70" />
                  </div>
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: settings.theme.accentColor,
                      boxShadow: `0 0 0 2px ${settings.theme.backgroundColor}`,
                    }}
                    className="absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full text-white"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`truncate font-semibold leading-tight ${
                        preset === 'compact' ? 'text-xs' : 'text-[13px]'
                      }`}
                    >
                      {activeSample.actorName}
                    </span>
                    {activeSample.city && (
                      <span
                        className={`truncate opacity-65 ${
                          preset === 'compact' ? 'text-[11px]' : 'text-xs'
                        }`}
                      >
                        • {activeSample.city}
                      </span>
                    )}
                    {activeSample.isDemo && (
                      <span className="shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 mix-blend-normal">
                        <span className="text-amber-500">Demo</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDismissed(true)}
                    aria-label="Önizleme bildirimini kapat"
                    className="shrink-0 rounded p-0.5 opacity-55 transition-opacity hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <p
                  className={`mt-0.5 truncate opacity-90 ${
                    preset === 'compact' ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  {activeSample.productTitle}
                </p>

                <div
                  className={`mt-1.5 flex items-center gap-1.5 ${
                    preset === 'compact' ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: settings.theme.accentColor,
                      boxShadow: `0 0 0 3px ${settings.theme.accentColor}28`,
                    }}
                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                  <span
                    style={{ color: settings.theme.accentColor }}
                    className="font-medium"
                  >
                    {activeSample.actionLabel}
                  </span>
                  <span className="opacity-65">• {activeSample.relativeTime}</span>
                </div>
              </div>
            </div>

            <div className="h-[3px] w-full bg-slate-500/15">
              <div
                style={{
                  width: '78%',
                  background: `linear-gradient(90deg, ${settings.theme.accentColor}, ${settings.theme.accentColor}cc)`,
                }}
                className="h-full rounded-r-full"
              />
            </div>
          </div>
        )}
      </div>

      {samples.length > 1 && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
          <span>
            Örnek {(sampleIndex % samples.length) + 1} / {samples.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setSampleIndex((prev) => (prev - 1 + samples.length) % samples.length)
              }
              aria-label="Önceki örnek bildirim"
              className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setSampleIndex((prev) => (prev + 1) % samples.length)}
              aria-label="Sonraki örnek bildirim"
              className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {settings.quiet_hours_enabled && (
        <p className="mt-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] text-neutral-600">
          Sessiz saatler aktif: <strong>{settings.quiet_hours_start}</strong> –{' '}
          <strong>{settings.quiet_hours_end}</strong> aralığında storefront&apos;ta popup
          gösterilmez.
        </p>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
        <div>
          <dt className="font-medium text-slate-800">İlk gecikme</dt>
          <dd>{settings.initial_delay_seconds} sn</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-800">Aralık</dt>
          <dd>{settings.interval_seconds} sn</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-800">Gösterim süresi</dt>
          <dd>{settings.display_duration_seconds} sn</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-800">Oturum limiti</dt>
          <dd>En fazla {settings.max_per_session}</dd>
        </div>
      </dl>
    </section>
  );
}
