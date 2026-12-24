'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';
import {
  EVENT_TYPES,
  EventType,
  NotificationMode,
  NotificationSettings,
  StoreEvent,
  StoreProduct,
} from '@/lib/types';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_ORDER_TEMPLATE,
  DEFAULT_PROMOTION_TEMPLATE,
  NotificationSettingsInput,
} from '@/lib/validation/settings';
import {
  getNotificationPreset,
  NOTIFICATION_THEME_PRESET_OPTIONS,
} from '@/lib/notifications/presets';
import { NotificationPreview } from '@/components/dashboard/NotificationPreview';

interface NotificationSettingsFormProps {
  storeId: string;
  initialSettings: NotificationSettings;
  isDemoMode: boolean;
  storeTimezone?: string;
  events?: StoreEvent[];
  products?: StoreProduct[];
  onDirtyChange?: (dirty: boolean) => void;
}

const NOTIFICATION_MODE_OPTIONS: Array<{
  id: NotificationMode;
  labelTr: string;
  descriptionTr: string;
}> = [
  {
    id: 'orders_only',
    labelTr: 'Gerçek Sipariş Bildirimleri',
    descriptionTr: 'Yalnızca doğrulanmış sipariş ve mağaza olaylarını gösterir.',
  },
  {
    id: 'smart_promotions',
    labelTr: 'Akıllı Ürün Tanıtımları',
    descriptionTr: 'Katalog ürünlerini satış gerçekleşmiş izlenimi vermeden öne çıkarır.',
  },
  {
    id: 'hybrid',
    labelTr: 'Karma Mod',
    descriptionTr: 'Gerçek siparişleri önceliklendirir; uygun sipariş yoksa ürün tanıtır.',
  },
];

const EVENT_TYPE_LABELS: Record<EventType, string> = {
  order_completed: 'Tamamlanan siparişler',
  product_added_to_cart: 'Sepete ekleme',
  product_viewed: 'Ürün inceleme',
  campaign: 'Kampanya duyuruları',
};

export function NotificationSettingsForm({
  storeId,
  initialSettings,
  isDemoMode,
  storeTimezone = 'Europe/Istanbul',
  events = [],
  products = [],
  onDirtyChange,
}: NotificationSettingsFormProps) {
  const router = useRouter();
  const normalizedInitial: NotificationSettingsInput = {
    enabled: initialSettings.enabled,
    notification_mode: initialSettings.notification_mode ?? 'orders_only',
    promotion_template:
      initialSettings.promotion_template ?? DEFAULT_PROMOTION_TEMPLATE,
    order_template: initialSettings.order_template ?? DEFAULT_ORDER_TEMPLATE,
    event_types: initialSettings.event_types,
    position: initialSettings.position,
    initial_delay_seconds: initialSettings.initial_delay_seconds,
    interval_seconds: initialSettings.interval_seconds,
    max_per_session: initialSettings.max_per_session,
    display_duration_seconds: initialSettings.display_duration_seconds,
    show_product_image: initialSettings.show_product_image,
    mask_customer_name: initialSettings.mask_customer_name,
    show_city: initialSettings.show_city ?? true,
    show_on_mobile: initialSettings.show_on_mobile,
    loop_notifications: initialSettings.loop_notifications ?? false,
    quiet_hours_enabled: initialSettings.quiet_hours_enabled ?? false,
    quiet_hours_start: initialSettings.quiet_hours_start ?? '23:00',
    quiet_hours_end: initialSettings.quiet_hours_end ?? '08:00',
    keyword_filter: initialSettings.keyword_filter ?? '',
    order_lookback_days: initialSettings.order_lookback_days ?? 30,
    theme: {
      ...initialSettings.theme,
      preset: getNotificationPreset(initialSettings.theme.preset),
    },
  };

  const [form, setForm] = useState<NotificationSettingsInput>(normalizedInitial);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(normalizedInitial),
  );

  const isDirty = JSON.stringify(form) !== savedSnapshot;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  function toggleEventType(type: EventType) {
    setForm((prev) => {
      const exists = prev.event_types.includes(type);
      const nextTypes = exists
        ? prev.event_types.filter((item) => item !== type)
        : [...prev.event_types, type];
      return { ...prev, event_types: nextTypes };
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/stores/${storeId}/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Ayarlar kaydedilemedi.'),
        });
        return;
      }
      setSavedSnapshot(JSON.stringify(form));
      setFeedback({ type: 'success', text: 'Bildirim ayarları kaydedildi.' });
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu ile bağlantı kurulurken hata oluştu.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-neutral-900">Bildirim Ayarları</h2>
              {isDirty && (
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  Kaydedilmemiş değişiklikler
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              Görünüm, içerik, zamanlama ve filtre kurallarını mağazanıza göre özelleştirin.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
            />
            <span>Aktif</span>
          </label>
        </div>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border p-3 text-xs ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* 1. Görünüm */}
        <section aria-labelledby="group-appearance" className="space-y-4">
          <div>
            <h3
              id="group-appearance"
              className="text-xs font-semibold uppercase tracking-wider text-neutral-700"
            >
              1. Görünüm
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Hazır tema, renk paleti, köşe yuvarlaklığı ve ekran konumunu ayarlayın.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {NOTIFICATION_THEME_PRESET_OPTIONS.map((option) => {
              const active = getNotificationPreset(form.theme.preset) === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      theme: { ...option.theme },
                    }))
                  }
                  className={`rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'border-teal-700 bg-teal-50/40 ring-1 ring-teal-700'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-900">
                      {option.labelTr}
                    </span>
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: option.theme.accentColor }}
                      className="h-2.5 w-2.5 rounded-full"
                    />
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-neutral-500">
                    {option.descriptionTr}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="theme-bg" className="block text-xs font-medium text-neutral-700">
                Arka plan
              </label>
              <div className="mt-1.5 flex h-9 items-center gap-2 rounded-md border border-neutral-200 bg-white px-2">
                <input
                  id="theme-bg"
                  type="color"
                  value={form.theme.backgroundColor}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, backgroundColor: e.target.value },
                    }))
                  }
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase text-neutral-600">
                  {form.theme.backgroundColor}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="theme-text" className="block text-xs font-medium text-neutral-700">
                Metin rengi
              </label>
              <div className="mt-1.5 flex h-9 items-center gap-2 rounded-md border border-neutral-200 bg-white px-2">
                <input
                  id="theme-text"
                  type="color"
                  value={form.theme.textColor}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, textColor: e.target.value },
                    }))
                  }
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase text-neutral-600">
                  {form.theme.textColor}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="theme-accent" className="block text-xs font-medium text-neutral-700">
                Vurgu rengi
              </label>
              <div className="mt-1.5 flex h-9 items-center gap-2 rounded-md border border-neutral-200 bg-white px-2">
                <input
                  id="theme-accent"
                  type="color"
                  value={form.theme.accentColor}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, accentColor: e.target.value },
                    }))
                  }
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase text-neutral-600">
                  {form.theme.accentColor}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="theme-border" className="block text-xs font-medium text-neutral-700">
                Kenarlık rengi
              </label>
              <div className="mt-1.5 flex h-9 items-center gap-2 rounded-md border border-neutral-200 bg-white px-2">
                <input
                  id="theme-border"
                  type="color"
                  value={form.theme.borderColor}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, borderColor: e.target.value },
                    }))
                  }
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] uppercase text-neutral-600">
                  {form.theme.borderColor}
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor="notif-radius" className="block text-xs font-medium text-neutral-700">
                Köşe yuvarlaklığı (px)
              </label>
              <input
                id="notif-radius"
                type="number"
                min={0}
                max={24}
                value={form.theme.borderRadius}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    theme: { ...prev.theme, borderRadius: Number(e.target.value) },
                  }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label htmlFor="notif-position" className="block text-xs font-medium text-neutral-700">
                Bildirim konumu
              </label>
              <select
                id="notif-position"
                value={form.position}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    position: e.target.value as 'bottom_left' | 'bottom_right',
                  }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              >
                <option value="bottom_left">Sol Alt</option>
                <option value="bottom_right">Sağ Alt</option>
              </select>
            </div>

            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-neutral-200 px-3 text-xs font-medium text-neutral-800">
              <input
                type="checkbox"
                checked={form.show_on_mobile}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, show_on_mobile: e.target.checked }))
                }
                className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
              />
              <span>Mobilde göster</span>
            </label>
          </div>
        </section>

        {/* 2. İçerik */}
        <section
          aria-labelledby="group-content"
          className="space-y-4 border-t border-neutral-100 pt-5"
        >
          <div>
            <h3
              id="group-content"
              className="text-xs font-semibold uppercase tracking-wider text-neutral-700"
            >
              2. İçerik
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Bildirim modunu, metin şablonlarını ve gizlilik tercihlerini belirleyin.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {NOTIFICATION_MODE_OPTIONS.map((option) => {
              const active = form.notification_mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      notification_mode: option.id,
                    }))
                  }
                  className={`rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'border-teal-700 bg-teal-50/40 ring-1 ring-teal-700'
                      : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
                >
                  <span className="block text-xs font-semibold text-neutral-900">
                    {option.labelTr}
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug text-neutral-500">
                    {option.descriptionTr}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="notif-order-template"
                className="block text-xs font-medium text-neutral-700"
              >
                Sipariş bildirim metni şablonu
              </label>
              <input
                id="notif-order-template"
                type="text"
                maxLength={160}
                value={form.order_template}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, order_template: e.target.value }))
                }
                placeholder={DEFAULT_ORDER_TEMPLATE}
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
              <p className="mt-1 text-[11px] text-neutral-500">
                <code>{'{customerName}'}</code>, <code>{'{city}'}</code>,{' '}
                <code>{'{productName}'}</code> kullanılabilir.
              </p>
            </div>

            <div>
              <label
                htmlFor="notif-promo-template"
                className="block text-xs font-medium text-neutral-700"
              >
                Ürün tanıtım metni şablonu
              </label>
              <input
                id="notif-promo-template"
                type="text"
                maxLength={160}
                value={form.promotion_template}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    promotion_template: e.target.value,
                  }))
                }
                placeholder={DEFAULT_PROMOTION_TEMPLATE}
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
              <p className="mt-1 text-[11px] text-neutral-500">
                <code>{'{productName}'}</code> ve <code>{'{category}'}</code> kullanılabilir.
              </p>
            </div>
          </div>

          <div className="grid gap-2 pt-1 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
              <input
                type="checkbox"
                checked={form.mask_customer_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, mask_customer_name: e.target.checked }))
                }
                className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
              />
              <span>Müşteri adını maskele</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
              <input
                type="checkbox"
                checked={form.show_city}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, show_city: e.target.checked }))
                }
                className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
              />
              <span>Şehir bilgisini göster</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
              <input
                type="checkbox"
                checked={form.show_product_image}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, show_product_image: e.target.checked }))
                }
                className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
              />
              <span>Ürün görselini göster</span>
            </label>
          </div>
        </section>

        {/* 3. Zamanlama */}
        <section
          aria-labelledby="group-timing"
          className="space-y-4 border-t border-neutral-100 pt-5"
        >
          <div>
            <h3
              id="group-timing"
              className="text-xs font-semibold uppercase tracking-wider text-neutral-700"
            >
              3. Zamanlama
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Gösterim sıklığını, havuz tekrarını ve sessiz saatleri ayarlayın.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="notif-delay" className="block text-xs font-medium text-neutral-700">
                İlk gösterime kadar gecikme (sn)
              </label>
              <input
                id="notif-delay"
                type="number"
                min={0}
                max={120}
                value={form.initial_delay_seconds}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, initial_delay_seconds: Number(e.target.value) }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label htmlFor="notif-interval" className="block text-xs font-medium text-neutral-700">
                Bildirimler arası süre (sn)
              </label>
              <input
                id="notif-interval"
                type="number"
                min={3}
                max={300}
                value={form.interval_seconds}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, interval_seconds: Number(e.target.value) }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label htmlFor="notif-duration" className="block text-xs font-medium text-neutral-700">
                Gösterim süresi (sn)
              </label>
              <input
                id="notif-duration"
                type="number"
                min={2}
                max={30}
                value={form.display_duration_seconds}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    display_duration_seconds: Number(e.target.value),
                  }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>

            <div>
              <label htmlFor="notif-max" className="block text-xs font-medium text-neutral-700">
                Oturum başına azami bildirim
              </label>
              <input
                id="notif-max"
                type="number"
                min={1}
                max={50}
                value={form.max_per_session}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, max_per_session: Number(e.target.value) }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-neutral-800">
            <input
              type="checkbox"
              checked={form.loop_notifications}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, loop_notifications: e.target.checked }))
              }
              className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
            />
            <span>
              Bildirim havuzunu tekrarla (liste bittiğinde oturum limitine kadar başa döner)
            </span>
          </label>

          <div className="space-y-3 rounded-md border border-neutral-200/80 bg-neutral-50/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-neutral-800">
                <input
                  type="checkbox"
                  checked={form.quiet_hours_enabled}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, quiet_hours_enabled: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
                />
                <span>Sessiz saatler (belirlenen saat aralığında bildirim gösterme)</span>
              </label>
              <span className="text-[11px] text-neutral-500">
                Saat dilimi: {storeTimezone}
              </span>
            </div>

            {form.quiet_hours_enabled && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="quiet-start"
                    className="block text-xs font-medium text-neutral-700"
                  >
                    Başlangıç saati
                  </label>
                  <input
                    id="quiet-start"
                    type="time"
                    value={form.quiet_hours_start}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, quiet_hours_start: e.target.value }))
                    }
                    className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="quiet-end"
                    className="block text-xs font-medium text-neutral-700"
                  >
                    Bitiş saati
                  </label>
                  <input
                    id="quiet-end"
                    type="time"
                    value={form.quiet_hours_end}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, quiet_hours_end: e.target.value }))
                    }
                    className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 4. Filtreler */}
        <section
          aria-labelledby="group-filters"
          className="space-y-4 border-t border-neutral-100 pt-5"
        >
          <div>
            <h3
              id="group-filters"
              className="text-xs font-semibold uppercase tracking-wider text-neutral-700"
            >
              4. Filtreler
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Hangi olayların, tarih aralığının ve anahtar kelimelerin gösterileceğini seçin.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {EVENT_TYPES.map((type) => (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-neutral-200 px-3 py-2 text-xs text-neutral-800"
              >
                <input
                  type="checkbox"
                  checked={form.event_types.includes(type)}
                  onChange={() => toggleEventType(type)}
                  className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
                />
                <span>{EVENT_TYPE_LABELS[type]}</span>
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="notif-lookback"
                className="block text-xs font-medium text-neutral-700"
              >
                Sipariş tarih filtresi
              </label>
              <select
                id="notif-lookback"
                value={form.order_lookback_days}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    order_lookback_days: Number(e.target.value) as 7 | 30 | 90,
                  }))
                }
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              >
                <option value={7}>Son 7 gün</option>
                <option value={30}>Son 30 gün</option>
                <option value={90}>Son 90 gün</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="notif-keywords"
                className="block text-xs font-medium text-neutral-700"
              >
                Ürün / kategori anahtar kelime filtresi
              </label>
              <input
                id="notif-keywords"
                type="text"
                maxLength={200}
                value={form.keyword_filter}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, keyword_filter: e.target.value }))
                }
                placeholder="Örn. hoodie, keten, yeni sezon"
                className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
              <p className="mt-1 text-[11px] text-neutral-500">
                Virgülle ayırın; boş bırakılırsa tüm ürünler gösterilir.
              </p>
            </div>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setForm(DEFAULT_NOTIFICATION_SETTINGS);
                setFeedback(null);
              }}
              className="inline-flex items-center justify-center rounded-md border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Varsayılana Dön
            </button>
            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setForm(JSON.parse(savedSnapshot) as NotificationSettingsInput);
                  setFeedback(null);
                }}
                className="inline-flex items-center justify-center rounded-md border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Değişiklikleri Geri Al
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
          </button>
        </div>
      </form>

      <div className="lg:col-span-5 lg:sticky lg:top-6 lg:self-start">
        <NotificationPreview
          settings={form}
          isDemoMode={isDemoMode}
          events={events}
          products={products}
        />
      </div>
    </div>
  );
}
