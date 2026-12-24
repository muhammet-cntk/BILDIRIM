'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';
import { Store } from '@/lib/types';
import { INTEGRATION_STATUS_BADGES } from '@/lib/integrations/status';
import { IntegrationMetadata } from '@/lib/integrations/types';

interface IntegrationCardProps {
  store: Store;
  appBaseUrl: string;
  integrations: IntegrationMetadata[];
  ikasOAuthReady: boolean;
  justConnected: boolean;
  totalImpressions?: number;
}

export function IntegrationCard({
  store,
  appBaseUrl,
  integrations,
  ikasOAuthReady,
  justConnected,
  totalImpressions = 0,
}: IntegrationCardProps) {
  const router = useRouter();
  const [updating, setUpdating] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [ikasStoreName, setIkasStoreName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const badge =
    INTEGRATION_STATUS_BADGES[store.integration_status] ??
    INTEGRATION_STATUS_BADGES.not_connected;
  const embedSnippet = `<script async src="${appBaseUrl}/embed/social-proof.js" data-store-id="${store.id}"></script>`;

  async function toggleDemoMode(enable: boolean) {
    setUpdating(true);
    setError(null);
    try {
      const response = await fetch(`/api/stores/${store.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          integration_provider: enable ? 'demo' : 'none',
          integration_status: enable ? 'demo' : 'not_connected',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(extractApiErrorMessage(data, 'Entegrasyon durumu güncellenemedi.'));
        return;
      }
      router.refresh();
    } catch {
      setError('Bağlantı hatası oluştu.');
    } finally {
      setUpdating(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch {
      setCopyStatus('error');
      setTimeout(() => setCopyStatus('idle'), 2500);
    }
  }

  return (
    <section className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">
            Entegrasyon &amp; Storefront Kurulumu
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Doğrulanmamış harici platformlar bağlıymış gibi gösterilmez.
          </p>
        </div>
        <span className={`rounded-md px-2.5 py-1 text-xs font-medium ${badge.className}`}>
          {badge.label}
        </span>
      </div>

      {justConnected && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900"
        >
          ikas mağaza bağlantısı doğrulandı ve etkinleştirildi.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-xs text-slate-700">
          <p className="font-semibold text-slate-900">
            {store.integration_status === 'connected'
              ? `Canlı Entegrasyon Aktif (${store.integration_provider})`
              : store.integration_status === 'demo'
                ? 'Demo Modu Aktif (Örnek Veri)'
                : 'Gerçek Entegrasyon Henüz Bağlı Değil'}
          </p>
          <p className="mt-0.5">
            {store.integration_status === 'connected'
              ? 'Doğrulanmış mağaza olayları storefront üzerinde gösterilebilir.'
              : store.integration_status === 'demo'
                ? 'Storefront üzerinde gösterilen olaylar açıkça Demo etiketi taşır.'
                : 'Önizleme için Demo Modunu açabilir veya aşağıdaki platform gereksinimlerini inceleyebilirsiniz.'}
          </p>
        </div>

        <button
          type="button"
          disabled={updating}
          onClick={() => toggleDemoMode(store.integration_status !== 'demo')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
        >
          {updating
            ? 'Güncelleniyor...'
            : store.integration_status === 'demo'
              ? 'Demo Modunu Kapat'
              : 'Demo Modunu Etkinleştir'}
        </button>
      </div>

      {ikasOAuthReady ? (
        <form
          action="/api/integrations/ikas/connect"
          method="GET"
          className="mt-4 flex flex-wrap items-end gap-2 rounded-lg border border-teal-200 bg-teal-50/60 p-3"
        >
          <input type="hidden" name="storeId" value={store.id} />
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="ikas-store-name"
              className="block text-xs font-medium text-slate-800"
            >
              ikas mağaza alt alan adı (storeName)
            </label>
            <input
              id="ikas-store-name"
              name="storeName"
              type="text"
              required
              pattern="[a-z0-9-]+"
              value={ikasStoreName}
              onChange={(e) => setIkasStoreName(e.target.value.trim().toLowerCase())}
              placeholder="ornek-magaza"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            ikas ile Bağla
          </button>
        </form>
      ) : (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">
              ikas Canlı Bağlantısı (Öncelikli Entegrasyon)
            </span>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
              Dış Hesap Anahtarı Bekliyor
            </span>
          </div>
          <p className="mt-1">
            Canlı ikas OAuth bağlantısı için sunucuda{' '}
            <code>IKAS_CLIENT_ID</code>, <code>IKAS_CLIENT_SECRET</code> ve{' '}
            <code>IKAS_REDIRECT_URI</code> ortam değişkenleri tanımlanmalıdır. Bu bilgiler
            eklenene kadar Demo Modu ile widget ve tasarım kurulumuna devam edebilirsiniz.
          </p>
        </div>
      )}

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-700">
              Storefront Embed Kodu
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                totalImpressions > 0
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              {totalImpressions > 0
                ? 'Kurulum Doğrulandı'
                : 'Gösterim Bekleniyor'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/demo-storefront/${store.id}`}
              className="text-xs font-semibold text-slate-800 underline hover:text-teal-700"
            >
              Demo Storefront&apos;ta Canlı Test Et →
            </Link>
            <button
              type="button"
              onClick={copySnippet}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              {copyStatus === 'copied'
                ? 'Kopyalandı'
                : copyStatus === 'error'
                  ? 'Kopyalanamadı — manuel seçin'
                  : 'Kodu kopyala'}
            </button>
          </div>
        </div>
        <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
          <code>{embedSnippet}</code>
        </pre>
        <p className="mt-1 text-[11px] text-slate-500">
          Mağaza temanızda <code>&lt;/body&gt;</code> etiketinden hemen önce ekleyin. Asenkron
          yüklenir; gizli anahtar veya yönetim tokenı içermez.
        </p>
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Platform Yol Haritası ve Durumları
          </h3>
          <span className="text-[11px] text-slate-500">
            Çalışmayan bağlantılar aktif gösterilmez
          </span>
        </div>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          {integrations
            .filter((item) => item.provider !== 'demo')
            .map((item) => {
              const isIkas = item.provider === 'ikas';
              const statusLabel = isIkas
                ? item.configured
                  ? 'Hazır'
                  : 'Dış Anahtar Bekliyor'
                : 'Yakında (Aktif Değil)';
              const statusClass = isIkas
                ? item.configured
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-900'
                : 'bg-slate-100 text-slate-700';

              return (
                <div
                  key={item.provider}
                  className="rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {item.displayName}
                      {isIkas && (
                        <span className="ml-1.5 text-[10px] font-medium text-teal-700">
                          • Öncelikli
                        </span>
                      )}
                    </span>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{item.summaryTr}</p>
                  {item.requiredCredentials.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Gerekli anahtarlar: {item.requiredCredentials.join(', ')}
                    </p>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}
