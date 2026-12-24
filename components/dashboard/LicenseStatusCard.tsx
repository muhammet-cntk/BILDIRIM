'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractApiErrorMessage } from '@/lib/http';
import {
  getEffectiveLicenseStatus,
  LICENSE_STATUS_BADGES,
  LicensePlanConfig,
} from '@/lib/licensing/config';
import { StoreLicense } from '@/lib/types';

interface LicenseStatusCardProps {
  storeId: string;
  initialLicense: StoreLicense | null;
  planConfig: LicensePlanConfig;
}

export function LicenseStatusCard({
  storeId,
  initialLicense,
  planConfig,
}: LicenseStatusCardProps) {
  const router = useRouter();
  const [license, setLicense] = useState<StoreLicense | null>(initialLicense);
  const [note, setNote] = useState(initialLicense?.payment_request_note ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const effectiveStatus = getEffectiveLicenseStatus(license);
  const badge = LICENSE_STATUS_BADGES[effectiveStatus];
  const displayPrice = license?.price_try ?? planConfig.priceTry;
  const displayDays = license?.duration_days ?? planConfig.durationDays;
  const displayPlan = license?.plan_name ?? planConfig.planName;

  async function handleRequestPaymentInfo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/stores/${storeId}/license/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: note.trim() || undefined }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: 'error',
          text: extractApiErrorMessage(data, 'Ödeme bilgisi talebi gönderilemedi.'),
        });
        return;
      }
      setLicense(data.license as StoreLicense);
      setFeedback({
        type: 'success',
        text: 'Ödeme bilgisi talebiniz alındı. Ödeme doğrulaması sonrası lisansınız yönetici tarafından aktifleştirilecektir.',
      });
      router.refresh();
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu ile bağlantı kurulurken hata oluştu.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Mağaza Lisansı"
      className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Mağaza Lisansı</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {displayPlan} · {displayPrice.toLocaleString('tr-TR')} TL / {displayDays} gün
          </p>
        </div>
        <span className={`rounded-md px-2.5 py-1 text-xs font-medium ${badge.className}`}>
          {badge.label}
        </span>
      </div>

      {effectiveStatus === 'expired' && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800"
        >
          Lisans süreniz dolduğu için canlı storefront bildirimleri durduruldu. Yenilemek için
          aşağıdan ödeme bilgisi talep edebilirsiniz.
        </div>
      )}

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/50 p-3">
          <dt className="text-[11px] font-medium text-neutral-500">Başlangıç Tarihi</dt>
          <dd className="mt-1 text-xs font-semibold text-neutral-900">
            {license?.starts_at
              ? new Date(license.starts_at).toLocaleDateString('tr-TR')
              : '—'}
          </dd>
        </div>
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/50 p-3">
          <dt className="text-[11px] font-medium text-neutral-500">Bitiş Tarihi</dt>
          <dd className="mt-1 text-xs font-semibold text-neutral-900">
            {license?.ends_at
              ? new Date(license.ends_at).toLocaleDateString('tr-TR')
              : '—'}
          </dd>
        </div>
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/50 p-3">
          <dt className="text-[11px] font-medium text-neutral-500">Son Ödeme Talebi</dt>
          <dd className="mt-1 text-xs font-semibold text-neutral-900">
            {license?.payment_requested_at
              ? new Date(license.payment_requested_at).toLocaleDateString('tr-TR')
              : 'Talep yok'}
          </dd>
        </div>
      </dl>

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

      {effectiveStatus !== 'active' && (
        <form
          onSubmit={handleRequestPaymentInfo}
          className="mt-4 space-y-3 border-t border-neutral-100 pt-4"
        >
          <div>
            <label
              htmlFor="license-request-note"
              className="block text-xs font-medium text-neutral-700"
            >
              Ödeme / Fatura Bilgisi Talebi Notu (isteğe bağlı)
            </label>
            <input
              id="license-request-note"
              type="text"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Örn. Havale bilgileri ve fatura için iletişime geçiniz"
              className="mt-1.5 block h-9 w-full rounded-md border border-neutral-200 px-3 text-sm text-neutral-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-neutral-500">
              İlk sürümde otomatik ödeme alınmaz; ödeme sonrası lisans yönetici tarafından
              aktifleştirilir.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Gönderiliyor...' : 'Ödeme Bilgisi Talep Et'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
