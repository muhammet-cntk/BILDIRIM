'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EVENT_TYPES, EventType, NotificationSettings } from '@/lib/types';
import { NotificationSettingsInput } from '@/lib/validation/settings';
import { NotificationPreview } from '@/components/dashboard/NotificationPreview';

interface NotificationSettingsFormProps {
  storeId: string;
  initialSettings: NotificationSettings;
  isDemoMode: boolean;
}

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
}: NotificationSettingsFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<NotificationSettingsInput>({
    enabled: initialSettings.enabled,
    event_types: initialSettings.event_types,
    position: initialSettings.position,
    initial_delay_seconds: initialSettings.initial_delay_seconds,
    interval_seconds: initialSettings.interval_seconds,
    max_per_session: initialSettings.max_per_session,
    display_duration_seconds: initialSettings.display_duration_seconds,
    show_product_image: initialSettings.show_product_image,
    mask_customer_name: initialSettings.mask_customer_name,
    show_on_mobile: initialSettings.show_on_mobile,
    theme: initialSettings.theme,
  });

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
        setFeedback({ type: 'error', text: data.error || 'Ayarlar kaydedilemedi.' });
        return;
      }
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
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Bildirim Ayarları</h2>
            <p className="text-xs text-slate-600">
              Görünüm, sıklık ve gizlilik kurallarını mağazanıza göre özelleştirin.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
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

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Gösterilecek Olay Türleri
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {EVENT_TYPES.map((type) => (
              <label
                key={type}
                className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
              >
                <input
                  type="checkbox"
                  checked={form.event_types.includes(type)}
                  onChange={() => toggleEventType(type)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                <span>{EVENT_TYPE_LABELS[type]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="notif-position" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="bottom_left">Sol Alt</option>
              <option value="bottom_right">Sağ Alt</option>
            </select>
          </div>

          <div>
            <label htmlFor="notif-delay" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="notif-interval" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="notif-duration" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="notif-max" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label htmlFor="notif-radius" className="block text-xs font-medium text-slate-800">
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
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="theme-bg" className="block text-xs font-medium text-slate-800">
              Arka plan
            </label>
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
              className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-1"
            />
          </div>

          <div>
            <label htmlFor="theme-text" className="block text-xs font-medium text-slate-800">
              Metin rengi
            </label>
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
              className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-1"
            />
          </div>

          <div>
            <label htmlFor="theme-accent" className="block text-xs font-medium text-slate-800">
              Vurgu rengi
            </label>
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
              className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-1"
            />
          </div>

          <div>
            <label htmlFor="theme-border" className="block text-xs font-medium text-slate-800">
              Kenarlık rengi
            </label>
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
              className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-1"
            />
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-800">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.mask_customer_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, mask_customer_name: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Müşteri adını maskele (ör. &quot;Ayşe K.&quot;)</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.show_product_image}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, show_product_image: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Ürün görselini göster</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.show_on_mobile}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, show_on_mobile: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Mobil cihazlarda göster</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
          </button>
        </div>
      </form>

      <div className="lg:col-span-5">
        <NotificationPreview settings={form} isDemoMode={isDemoMode} />
      </div>
    </div>
  );
}
