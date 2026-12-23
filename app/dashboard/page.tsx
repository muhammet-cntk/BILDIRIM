import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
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

  const { data: storesData } = await supabase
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
            <h1 className="text-2xl font-bold text-slate-900">Genel Bakış</h1>
            <p className="text-sm text-slate-600">
              Mağazalarınızın doğrulanmış olay ve gösterim özeti.
            </p>
          </div>
          <Link
            href="/dashboard/stores"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Mağazaları Yönet
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Toplam Mağaza</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stores.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Kayıtlı Olay</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{eventCount}</p>
            {eventCount === 0 && (
              <p className="mt-1 text-xs text-slate-500">Veri bekleniyor</p>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Bildirim Gösterimi</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{impressionCount}</p>
            {impressionCount === 0 && (
              <p className="mt-1 text-xs text-slate-500">Veri bekleniyor</p>
            )}
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Mağazalarınız</h2>
          {stores.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
              Henüz mağaza eklemediniz.{' '}
              <Link href="/dashboard/stores" className="font-semibold text-teal-700 underline">
                İlk mağazanızı oluşturun
              </Link>
              .
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {stores.map((store) => (
                <li key={store.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{store.name}</p>
                    <p className="text-xs text-slate-500">{store.domain}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {store.integration_status === 'demo'
                        ? 'Demo Modu'
                        : store.integration_status === 'connected'
                          ? 'Bağlı'
                          : 'Bağlı Değil'}
                    </span>
                    <Link
                      href={`/dashboard/stores/${store.id}`}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Yönet →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
