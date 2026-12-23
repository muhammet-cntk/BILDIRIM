'use client';

import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { NotificationSettingsInput } from '@/lib/validation/settings';
import { maskCustomerName } from '@/lib/notifications/mask';

interface NotificationPreviewProps {
  settings: NotificationSettingsInput;
  isDemoMode: boolean;
}

export function NotificationPreview({ settings, isDemoMode }: NotificationPreviewProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [dismissed, setDismissed] = useState(false);

  const actor = settings.mask_customer_name ? maskCustomerName('Ayşe Kaya') : 'Ayşe Kaya';
  const hiddenOnMobile = viewport === 'mobile' && !settings.show_on_mobile;
  const isRight = settings.position === 'bottom_right';

  return (
    <section
      aria-label="Canlı Bildirim Önizlemesi"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Canlı Önizleme</h2>
          <p className="text-xs text-slate-600">
            Ziyaretçilerin mağazanızda göreceği bildirim kartı örneği.
          </p>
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

      <div
        className={`relative mx-auto overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-100 p-4 ${
          viewport === 'mobile' ? 'h-64 max-w-[320px]' : 'h-64 w-full'
        }`}
      >
        <div className="space-y-2 opacity-45">
          <div className="h-3 w-1/3 rounded bg-slate-300" />
          <div className="h-24 w-full rounded-lg bg-slate-200" />
          <div className="h-3 w-2/3 rounded bg-slate-300" />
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
          <div className="absolute bottom-3 left-3">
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
            style={{
              backgroundColor: settings.theme.backgroundColor,
              color: settings.theme.textColor,
              borderColor: settings.theme.borderColor,
              borderRadius: `${settings.theme.borderRadius}px`,
            }}
            className={`absolute bottom-3 flex w-[calc(100%-24px)] max-w-[320px] items-start gap-2.5 border p-3 shadow-lg ${
              isRight ? 'right-3' : 'left-3'
            }`}
          >
            {settings.show_product_image && (
              <div
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-xs font-semibold text-slate-600"
              >
                Ürün
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: settings.theme.accentColor }}
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                />
                {isDemoMode && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                    Demo
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold leading-snug">
                İstanbul bölgesinden {actor} az önce sipariş verdi
              </p>
              <p className="mt-0.5 text-[11px] opacity-80">
                Organik Pamuklu Oversize Sweatshirt • 3 dakika önce
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Önizleme bildirimini kapat"
              className="shrink-0 rounded px-1 text-base leading-none opacity-65 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}
      </div>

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
