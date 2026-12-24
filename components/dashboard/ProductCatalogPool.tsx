'use client';

import { useState } from 'react';
import { ExternalLink, RefreshCw, ShoppingBag } from 'lucide-react';
import { extractApiErrorMessage } from '@/lib/http';
import { Store, StoreProduct } from '@/lib/types';

interface ProductCatalogPoolProps {
  store: Store;
  initialProducts: StoreProduct[];
  ikasOAuthReady: boolean;
}

export function ProductCatalogPool({
  store,
  initialProducts,
  ikasOAuthReady,
}: ProductCatalogPoolProps) {
  const [products, setProducts] = useState<StoreProduct[]>(initialProducts);
  const [syncing, setSyncing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const isIkasConnected =
    store.integration_provider === 'ikas' && store.integration_status === 'connected';
  const canSync = isIkasConnected && ikasOAuthReady;
  const lastSyncedAt = products[0]?.synced_at ?? null;
  const promotedCount = products.filter((p) => p.is_promoted).length;

  async function handleSync() {
    if (!canSync) return;
    setSyncing(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/stores/${store.id}/products/sync`, {
        method: 'POST',
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Ürün kataloğu senkronize edilemedi.'),
        });
        return;
      }

      setProducts(Array.isArray(data.products) ? data.products : []);
      setFeedback({
        type: 'success',
        text: `${data.syncedCount ?? 0} ürün ikas kataloğundan senkronize edildi.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu ile bağlantı kurulurken hata oluştu.' });
    } finally {
      setSyncing(false);
    }
  }

  async function togglePromoted(product: StoreProduct) {
    const nextPromoted = !product.is_promoted;
    setUpdatingId(product.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/stores/${store.id}/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_promoted: nextPromoted }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Ürün tanıtım durumu güncellenemedi.'),
        });
        return;
      }

      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id ? { ...item, is_promoted: nextPromoted } : item,
        ),
      );
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu ile bağlantı kurulurken hata oluştu.' });
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <section
      aria-label="Tanıtım Ürün Havuzu"
      className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">Tanıtım Ürün Havuzu</h2>
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700">
              {promotedCount} / {products.length} aktif
            </span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Son senkronizasyon:{' '}
            {lastSyncedAt
              ? new Date(lastSyncedAt).toLocaleString('tr-TR')
              : 'Henüz senkronize edilmedi'}
          </p>
        </div>

        <button
          type="button"
          disabled={!canSync || syncing}
          onClick={handleSync}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 stroke-[1.75] ${syncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{syncing ? 'Senkronize ediliyor...' : 'Ürünleri Senkronize Et'}</span>
        </button>
      </div>

      {!isIkasConnected && (
        <div
          role="status"
          className="mt-4 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600"
        >
          Ürün kataloğu senkronizasyonu için aktif bir <strong>ikas</strong> mağaza bağlantısı
          gereklidir. Gerçek bağlantı kurulmadan senkronizasyon kullanılamaz.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-md border p-3 text-xs ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {products.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-neutral-200 px-4 py-8 text-center">
          <p className="text-xs font-medium text-neutral-800">
            Henüz senkronize edilmiş ürün yok
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            ikas mağazanızı bağlayıp ürünleri senkronize ettiğinizde tanıtılacak ürünleri
            buradan seçebilirsiniz.
          </p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-neutral-100">
          {products.map((product) => (
            <li
              key={product.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50">
                  {product.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.image_url}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ShoppingBag
                      className="h-4 w-4 stroke-[1.75] text-neutral-400"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-xs font-semibold text-neutral-900">
                      {product.title}
                    </p>
                    {product.product_url && (
                      <a
                        href={product.product_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${product.title} ürün sayfasını aç`}
                        className="shrink-0 text-neutral-400 transition hover:text-teal-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                    {product.category || 'Kategorisiz'}
                  </p>
                </div>
              </div>

              <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50">
                <input
                  type="checkbox"
                  checked={product.is_promoted}
                  disabled={updatingId === product.id}
                  onChange={() => togglePromoted(product)}
                  className="h-4 w-4 rounded border-neutral-300 text-teal-700 focus:ring-teal-700"
                />
                <span>{product.is_promoted ? 'Tanıtımda' : 'Hariç'}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
