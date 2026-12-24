import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { INTEGRATION_STATUS_BADGES } from '@/lib/integrations/status';
import { isAdminEmail } from '@/lib/licensing/config';
import { Store } from '@/lib/types';

export default async function DashboardOverviewPage() {
  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
          <h1 className="text-lg font-bold">Supabase Yapılandırması Gerekli</h1>
          <p className="mt-2">
            Yönetim panelini çalıştırmak için <code>.env.example</code> dosyasını{' '}
            <code>.env.local</code> olarak kopyalayıp Supabase bağlantı bilgilerinizi
            ekleyin.
          </p>
          <Link href="/" className="mt-4 inline-block font-semibold text-teal-800 underline">
            Ana sayfaya dön
          </Link>
        </div>
      </main>
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: storesData, error: storesError } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false });

  const stores = (storesData as Store[] | null) ?? [];
  const storeIds = stores.map((s) => s.id);

  let eventCount = 0;
  let impressionCount = 0;

  if (storeIds.length > 0) {
    const [{ count: evCount }, { count: impCount }] = await Promise.all([
      supabase
        .from('store_events')
        .select('id', { count: 'exact', head: true })
        .in('store_id', storeIds),
      supabase
        .from('notification_impressions')
        .select('id', { count: 'exact', head: true })
        .in('store_id', storeIds),
    ]);
    eventCount = evCount ?? 0;
    impressionCount = impCount ?? 0;
  }

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-neutral-900">Genel Bakış</h1>
            <p className="mt-0.5 text-xs text-neutral-500">
              Mağazalarınızın doğrulanmış olay ve gösterim özeti.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdminEmail(user.email) && (
              <Link
                href="/dashboard/admin/licenses"
                className="inline-flex items-center justify-center rounded-md border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
              >
                Yönetici: Lisanslar
              </Link>
            )}
            <Link
              href="/dashboard/stores"
              className="inline-flex items-center justify-center rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Mağazaları Yönet
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-neutral-500">Toplam Mağaza</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-neutral-900">
              {stores.length}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-neutral-500">Kayıtlı Olay</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-neutral-900">
              {eventCount}
            </p>
            {eventCount === 0 && (
              <p className="mt-1 text-xs text-neutral-500">Veri bekleniyor</p>
            )}
          </div>
          <div className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <p className="text-xs font-medium text-neutral-500">Bildirim Gösterimi</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-neutral-900">
              {impressionCount}
            </p>
            {impressionCount === 0 && (
              <p className="mt-1 text-xs text-neutral-500">Veri bekleniyor</p>
            )}
          </div>
        </div>

        <section className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="text-sm font-semibold text-neutral-900">Mağazalarınız</h2>
          {storesError ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              Mağaza verileri yüklenemedi. Veritabanı tablolarının (migration) uygulandığından
              emin olun.
            </div>
          ) : stores.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
              Henüz mağaza eklemediniz.{' '}
              <Link href="/dashboard/stores" className="font-semibold text-teal-700 underline">
                İlk mağazanızı oluşturun
              </Link>
              .
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {stores.map((store) => {
                const badge =
                  INTEGRATION_STATUS_BADGES[store.integration_status] ??
                  INTEGRATION_STATUS_BADGES.not_connected;
                return (
                  <li key={store.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                      <p className="text-xs text-slate-500">{store.domain}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <Link
                        href={`/dashboard/stores/${store.id}`}
                        className="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        Yönet →
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
