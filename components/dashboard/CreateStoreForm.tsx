'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';

interface CreateStoreFormProps {
  ikasOAuthReady?: boolean;
}

type InitialPlatformChoice = 'demo' | 'ikas';

export function CreateStoreForm({ ikasOAuthReady = false }: CreateStoreFormProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [timezone, setTimezone] = useState('Europe/Istanbul');
  const [currency, setCurrency] = useState('TRY');
  const [platformChoice, setPlatformChoice] = useState<InitialPlatformChoice>('demo');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    const isDemo = platformChoice === 'demo';

    try {
      const response = await fetch('/api/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          domain,
          timezone,
          currency,
          integration_provider: isDemo ? 'demo' : 'ikas',
          integration_status: isDemo ? 'demo' : 'not_connected',
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(extractApiErrorMessage(data, 'Mağaza oluşturulamadı.'));
        return;
      }

      setName('');
      setDomain('');
      router.push(`/dashboard/stores/${data.store.id}?setup=1`);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Yeni Mağaza Kurulumu
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Adım 1/4: Mağaza bilgilerini ve başlangıç platformunu seçin; ardından widget kurulumu ve
            canlı önizleme adımına yönlendirileceksiniz.
          </p>
        </div>
        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
          Kurulum Sihirbazı
        </span>
      </div>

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

      <fieldset className="mt-4">
        <legend className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          Platform / Başlangıç Modu Seçimi
        </legend>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
              platformChoice === 'demo'
                ? 'border-teal-700 bg-teal-50/60 ring-1 ring-teal-700'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <input
              type="radio"
              name="platformChoice"
              value="demo"
              checked={platformChoice === 'demo'}
              onChange={() => setPlatformChoice('demo')}
              className="mt-0.5 h-4 w-4 text-teal-700"
            />
            <span>
              <span className="block font-semibold text-slate-900">
                Demo Modu ile Başla (Önerilen)
              </span>
              <span className="mt-0.5 block text-slate-600">
                Açıkça etiketlenmiş örnek sipariş ve sepet olaylarıyla widget&apos;ı hemen
                önizleyin.
              </span>
            </span>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
              platformChoice === 'ikas'
                ? 'border-teal-700 bg-teal-50/60 ring-1 ring-teal-700'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <input
              type="radio"
              name="platformChoice"
              value="ikas"
              checked={platformChoice === 'ikas'}
              onChange={() => setPlatformChoice('ikas')}
              className="mt-0.5 h-4 w-4 text-teal-700"
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                <span>ikas Entegrasyonu</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  {ikasOAuthReady ? 'OAuth Hazır' : 'Dış Anahtar Bekliyor'}
                </span>
              </span>
              <span className="mt-0.5 block text-slate-600">
                {ikasOAuthReady
                  ? 'Sonraki adımda ikas mağaza hesabınızı OAuth ile bağlayın.'
                  : 'ikas OAuth anahtarları henüz tanımlı değil; mağaza bağlantı bekleyen durumda açılır.'}
              </span>
            </span>
          </label>
        </div>

        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            <span>
              <strong className="text-slate-700">Shopify</strong> — OAuth &amp; Webhook
            </span>
            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
              Yakında
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            <span>
              <strong className="text-slate-700">WooCommerce</strong> — REST API &amp; Webhook
            </span>
            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
              Yakında
            </span>
          </div>
        </div>
      </fieldset>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {loading ? 'Oluşturuluyor...' : 'Mağaza Oluştur ve Kuruluma Geç →'}
        </button>
      </div>
    </form>
  );
}
