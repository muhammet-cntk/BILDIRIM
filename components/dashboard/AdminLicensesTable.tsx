'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';
import {
  getEffectiveLicenseStatus,
  LICENSE_STATUS_BADGES,
  LicensePlanConfig,
} from '@/lib/licensing/config';
import { Store, StoreLicense } from '@/lib/types';

export interface AdminStoreLicenseRow {
  store: Pick<Store, 'id' | 'name' | 'domain' | 'integration_status'>;
  license: StoreLicense | null;
}

interface AdminLicensesTableProps {
  rows: AdminStoreLicenseRow[];
  planConfig: LicensePlanConfig;
}

export function AdminLicensesTable({ rows, planConfig }: AdminLicensesTableProps) {
  const router = useRouter();
  const [items, setItems] = useState<AdminStoreLicenseRow[]>(rows);
  const [busyStoreId, setBusyStoreId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  async function handleAction(storeId: string, action: 'activate' | 'expire') {
    setBusyStoreId(storeId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/licenses/${storeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          durationDays: planConfig.durationDays,
          priceTry: planConfig.priceTry,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Lisans güncellenemedi.'),
        });
        return;
      }

      const updated = data.license as StoreLicense;
      setItems((prev) =>
        prev.map((row) =>
          row.store.id === storeId ? { ...row, license: updated } : row,
        ),
      );
      setFeedback({
        type: 'success',
        text:
          action === 'activate'
            ? 'Yıllık lisans manuel olarak aktifleştirildi.'
            : 'Lisans süresi sonlandırıldı.',
      });
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu ile bağlantı kurulurken hata oluştu.' });
    } finally {
      setBusyStoreId(null);
    }
  }

  return (
    <section className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Mağaza Lisansları</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Varsayılan plan: {planConfig.planName} ·{' '}
            {planConfig.priceTry.toLocaleString('tr-TR')} TL / {planConfig.durationDays} gün
          </p>
        </div>
      </div>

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

      {items.length === 0 ? (
        <p className="mt-4 text-xs text-neutral-500">Kayıtlı mağaza bulunamadı.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Mağaza</th>
                <th className="py-2 pr-3 font-medium">Durum</th>
                <th className="py-2 pr-3 font-medium">Başlangıç</th>
                <th className="py-2 pr-3 font-medium">Bitiş</th>
                <th className="py-2 pr-3 font-medium">Ödeme Talebi</th>
                <th className="py-2 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {items.map(({ store, license }) => {
                const status = getEffectiveLicenseStatus(license);
                const badge = LICENSE_STATUS_BADGES[status];
                const busy = busyStoreId === store.id;

                return (
                  <tr key={store.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-neutral-900">{store.name}</p>
                      <p className="text-[11px] text-neutral-500">{store.domain}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-neutral-700">
                      {license?.starts_at
                        ? new Date(license.starts_at).toLocaleDateString('tr-TR')
                        : '—'}
                    </td>
                    <td className="py-3 pr-3 text-neutral-700">
                      {license?.ends_at
                        ? new Date(license.ends_at).toLocaleDateString('tr-TR')
                        : '—'}
                    </td>
                    <td className="max-w-[220px] py-3 pr-3 text-neutral-600">
                      {license?.payment_requested_at ? (
                        <div>
                          <p className="text-[11px] font-medium text-neutral-800">
                            {new Date(license.payment_requested_at).toLocaleDateString('tr-TR')}
                          </p>
                          {license.payment_request_note && (
                            <p className="truncate text-[11px] text-neutral-500">
                              {license.payment_request_note}
                            </p>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAction(store.id, 'activate')}
                          className="rounded-md bg-teal-700 px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-teal-800 disabled:opacity-50"
                        >
                          {busy ? '...' : 'Aktifleştir (Yıllık)'}
                        </button>
                        {status !== 'expired' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAction(store.id, 'expire')}
                            className="rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
                          >
                            Sonlandır
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
