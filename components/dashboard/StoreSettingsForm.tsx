'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';
import { Store } from '@/lib/types';

interface StoreSettingsFormProps {
  store: Store;
  onDirtyChange?: (dirty: boolean) => void;
}

export function StoreSettingsForm({ store, onDirtyChange }: StoreSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(store.name);
  const [domain, setDomain] = useState(store.domain);
  const [timezone, setTimezone] = useState(store.timezone);
  const [currency, setCurrency] = useState(store.currency);
  const [saved, setSaved] = useState({
    name: store.name,
    domain: store.domain,
    timezone: store.timezone,
    currency: store.currency,
  });

  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const isDirty =
    name !== saved.name ||
    domain !== saved.domain ||
    timezone !== saved.timezone ||
    currency !== saved.currency;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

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
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Mağaza bilgileri kaydedilemedi.'),
        });
        return;
      }

      setSaved({ name, domain, timezone, currency });
      setFeedback({ type: 'success', text: 'Mağaza bilgileri güncellendi.' });
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Bağlantı hatası oluştu.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStore() {
    setDeleting(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/stores/${store.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Mağaza silinemedi.',
        });
        setConfirmingDelete(false);
        return;
      }
      router.push('/dashboard/stores');
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Mağaza silinirken bağlantı hatası oluştu.' });
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-neutral-900">Mağaza Ayarları</h2>
              {isDirty && (
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  Kaydedilmemiş değişiklikler
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              Alan adı değişikliği storefront CORS izinlerini de etkiler.
            </p>
          </div>
        </div>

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
            <label
              htmlFor="edit-store-currency"
              className="block text-xs font-medium text-slate-800"
            >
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

        <div className="mt-5 flex justify-end border-t border-neutral-100 pt-4">
          <button
            type="submit"
            disabled={saving || deleting}
            className="inline-flex items-center justify-center rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor...' : 'Mağazayı Güncelle'}
          </button>
        </div>
      </form>

      <section
        aria-label="Tehlikeli Bölge"
        className="rounded-lg border border-red-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900">Tehlikeli Bölge — Mağazayı Sil</h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Bu işlem geri alınamaz. Mağazaya ait tüm ayarlar, olaylar ve gösterimler kalıcı
              olarak silinir.
            </p>
          </div>

          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center justify-center rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >
              Mağazayı Sil
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-red-800">
                Silme işlemini onaylıyor musunuz?
              </span>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteStore}
                className="inline-flex items-center justify-center rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? 'Siliniyor...' : 'Evet, Kalıcı Olarak Sil'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="inline-flex items-center justify-center rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Vazgeç
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
