'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Store } from '@/lib/types';

interface StoreSettingsFormProps {
  store: Store;
}

export function StoreSettingsForm({ store }: StoreSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(store.name);
  const [domain, setDomain] = useState(store.domain);
  const [timezone, setTimezone] = useState(store.timezone);
  const [currency, setCurrency] = useState(store.currency);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/stores/${store.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, domain, timezone, currency }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFeedback({ type: 'error', text: data.error || 'Mağaza bilgileri kaydedilemedi.' });
        return;
      }

      setFeedback({ type: 'success', text: 'Mağaza bilgileri güncellendi.' });
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Bağlantı hatası oluştu.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-base font-semibold text-slate-900">Mağaza Ayarları</h2>
      <p className="mt-1 text-xs text-slate-600">
        Alan adı değişikliği storefront CORS izinlerini de etkiler.
      </p>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-3 rounded-lg border p-2.5 text-xs ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-store-name" className="block text-xs font-medium text-slate-800">
            Mağaza adı
          </label>
          <input
            id="edit-store-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="edit-store-domain" className="block text-xs font-medium text-slate-800">
            Alan adı
          </label>
          <input
            id="edit-store-domain"
            type="text"
            required
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="edit-store-tz" className="block text-xs font-medium text-slate-800">
            Saat dilimi
          </label>
          <select
            id="edit-store-tz"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="Europe/Istanbul">Europe/Istanbul</option>
            <option value="UTC">UTC</option>
            <option value="Europe/London">Europe/London</option>
            <option value="America/New_York">America/New_York</option>
          </select>
        </div>

        <div>
          <label htmlFor="edit-store-currency" className="block text-xs font-medium text-slate-800">
            Para birimi
          </label>
          <select
            id="edit-store-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="TRY">TRY</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? 'Kaydediliyor...' : 'Mağazayı Güncelle'}
        </button>
      </div>
    </form>
  );
}
