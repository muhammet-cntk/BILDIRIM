'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IntegrationStatus, Store } from '@/lib/types';
import { IntegrationMetadata } from '@/lib/integrations/types';

interface IntegrationCardProps {
  store: Store;
  appBaseUrl: string;
  integrations: IntegrationMetadata[];
}

const STATUS_LABELS: Record<IntegrationStatus, { label: string; className: string }> = {
  connected: { label: 'Bağlı', className: 'bg-emerald-100 text-emerald-900' },
  pending: { label: 'Bağlantı Bekliyor', className: 'bg-blue-100 text-blue-900' },
  error: { label: 'Hata', className: 'bg-red-100 text-red-900' },
  demo: { label: 'Demo Modu', className: 'bg-amber-100 text-amber-900' },
  not_connected: { label: 'Bağlı Değil', className: 'bg-slate-200 text-slate-800' },
};

export function IntegrationCard({
  store,
  appBaseUrl,
  integrations,
}: IntegrationCardProps) {
  const router = useRouter();
  const [updating, setUpdating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const badge = STATUS_LABELS[store.integration_status] ?? STATUS_LABELS.not_connected;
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
        setError(data.error || 'Entegrasyon durumu güncellenemedi.');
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
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Entegrasyon &amp; Storefront Kurulumu
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Doğrulanmamış harici platformlar bağlıymış gibi gösterilmez.
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}>
          {badge.label}
        </span>
      </div>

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
            {store.integration_status === 'demo'
              ? 'Demo Modu Aktif (Örnek Veri)'
              : 'Gerçek Entegrasyon Henüz Bağlı Değil'}
          </p>
          <p className="mt-0.5">
            {store.integration_status === 'demo'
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

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Storefront Embed Kodu
          </h3>
          <button
            type="button"
            onClick={copySnippet}
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            {copied ? 'Kopyalandı' : 'Kodu kopyala'}
          </button>
        </div>
        <pre className="mt-1.5 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
          <code>{embedSnippet}</code>
        </pre>
        <p className="mt-1 text-[11px] text-slate-500">
          Asenkron yüklenir; gizli anahtar veya yönetim tokenı içermez.
        </p>
      </div>

      <div className="mt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          Platform Adaptör Durumu
        </h3>
        <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
          {integrations
            .filter((item) => item.provider !== 'demo')
            .map((item) => (
              <div
                key={item.provider}
                className="rounded-lg border border-slate-200 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{item.displayName}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {item.configured ? 'Hazır' : 'Bağlı Değil'}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{item.summaryTr}</p>
                {item.requiredCredentials.length > 0 && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Gerekli anahtarlar: {item.requiredCredentials.join(', ')}
                  </p>
                )}
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
