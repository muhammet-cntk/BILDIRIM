'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export function CreateStoreForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [timezone, setTimezone] = useState('Europe/Istanbul');
  const [currency, setCurrency] = useState('TRY');
  const [enableDemo, setEnableDemo] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const response = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          domain,
          timezone,
          currency,
          integration_provider: enableDemo ? 'demo' : 'none',
          integration_status: enableDemo ? 'demo' : 'not_connected',
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || 'Mağaza oluşturulamadı.');
        return;
      }

      setName('');
      setDomain('');
      router.push(`/dashboard/stores/${data.store.id}`);
      router.refresh();
    } catch {
      setErrorMessage('Sunucu ile bağlantı kurulurken hata oluştu.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-base font-semibold text-slate-900">Yeni Mağaza Oluştur</h2>
      <p className="mt-1 text-xs text-slate-600">
        Mağazanızı ekleyin; gerçek entegrasyon hazır değilse Demo Modu ile önizleyebilirsiniz.
      </p>

      {errorMessage && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="store-name" className="block text-xs font-medium text-slate-800">
            Mağaza adı
          </label>
          <input
            id="store-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Anadolu Butik"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label htmlFor="store-domain" className="block text-xs font-medium text-slate-800">
            Alan adı
          </label>
          <input
            id="store-domain"
            type="text"
            required
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="ornek-magaza.com"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label htmlFor="store-timezone" className="block text-xs font-medium text-slate-800">
            Saat dilimi
          </label>
          <select
            id="store-timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="Europe/Istanbul">Europe/Istanbul (TRT)</option>
            <option value="UTC">UTC</option>
            <option value="Europe/London">Europe/London</option>
            <option value="America/New_York">America/New_York</option>
          </select>
        </div>

        <div>
          <label htmlFor="store-currency" className="block text-xs font-medium text-slate-800">
            Para birimi
          </label>
          <select
            id="store-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="TRY">TRY (₺)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>
      </div>

      <label className="mt-4 flex items-start gap-2.5 text-xs text-slate-700">
        <input
          type="checkbox"
          checked={enableDemo}
          onChange={(e) => setEnableDemo(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
        />
        <span>
          <strong>Demo Modunu etkinleştir</strong> (Gerçek mağaza entegrasyonu bağlanana kadar
          açıkça etiketlenmiş örnek olaylarla önizleme yapın).
        </span>
      </label>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {loading ? 'Oluşturuluyor...' : 'Mağaza Oluştur'}
        </button>
      </div>
    </form>
  );
}
