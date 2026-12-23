'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EventType, StoreEvent } from '@/lib/types';

interface EventsTableProps {
  storeId: string;
  events: StoreEvent[];
  isDemoMode: boolean;
}

const EVENT_LABELS: Record<EventType, string> = {
  order_completed: 'Sipariş Tamamlandı',
  product_added_to_cart: 'Sepete Eklendi',
  product_viewed: 'Ürün İncelendi',
  campaign: 'Kampanya Duyurusu',
};

export function EventsTable({ storeId, events, isDemoMode }: EventsTableProps) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddCampaign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/stores/${storeId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_type: 'campaign',
          source: isDemoMode ? 'demo' : 'manual',
          payload: {
            campaignTitle: title.trim(),
            campaignSubtitle: subtitle.trim() || undefined,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Duyuru eklenemedi.');
        return;
      }
      setTitle('');
      setSubtitle('');
      router.refresh();
    } catch {
      setError('Bağlantı hatası oluştu.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Son Olaylar</h2>
          <p className="text-xs text-slate-600">
            Her olayın kaynağı ve doğrulama durumu ayrı gösterilir.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAddCampaign}
        className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3"
      >
        <div>
          <label htmlFor="campaign-title" className="block text-xs font-medium text-slate-800">
            Kampanya duyurusu ekle
          </label>
          <input
            id="campaign-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn. Bugüne özel ücretsiz kargo"
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
          />
        </div>
        <div>
          <label htmlFor="campaign-sub" className="block text-xs font-medium text-slate-800">
            Alt açıklama (isteğe bağlı)
          </label>
          <input
            id="campaign-sub"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Tüm siparişlerde geçerli"
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? 'Ekleniyor...' : 'Duyuru Ekle'}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-700 sm:col-span-3">
            {error}
          </p>
        )}
      </form>

      {events.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
          Henüz olay kaydı yok. Veri bekleniyor.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-3 font-semibold">Olay Türü</th>
                <th className="py-2 pr-3 font-semibold">Kaynak</th>
                <th className="py-2 pr-3 font-semibold">Doğrulama</th>
                <th className="py-2 pr-3 font-semibold">Özet</th>
                <th className="py-2 font-semibold">Zaman</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    {EVENT_LABELS[ev.event_type]}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        ev.source === 'demo'
                          ? 'bg-amber-100 text-amber-900'
                          : ev.source === 'provider'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {ev.source === 'demo'
                        ? 'Demo'
                        : ev.source === 'provider'
                          ? 'Sağlayıcı'
                          : 'Manuel'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">
                    {ev.verified ? 'Doğrulandı' : 'Doğrulanmadı'}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">
                    {ev.payload?.productTitle || ev.payload?.campaignTitle || '—'}
                  </td>
                  <td className="py-2.5 text-slate-500">
                    {new Date(ev.occurred_at).toLocaleString('tr-TR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
