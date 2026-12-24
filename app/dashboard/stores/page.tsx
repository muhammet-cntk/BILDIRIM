import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { getIkasOAuthConfig } from '@/lib/integrations/ikas/oauth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { CreateStoreForm } from '@/components/dashboard/CreateStoreForm';
import { INTEGRATION_STATUS_BADGES } from '@/lib/integrations/status';
import { Store } from '@/lib/types';

export default async function StoresPage() {
  if (!isSupabaseConfigured()) {
    redirect('/dashboard');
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

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900">Mağazalar</h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            Yalnızca sahibi olduğunuz mağazalar listelenir.
          </p>
        </div>

        <CreateStoreForm ikasOAuthReady={getIkasOAuthConfig() !== null} />

        <section className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="text-sm font-semibold text-neutral-900">Mevcut Mağazalar</h2>
          {storesError ? (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              Mağazalar yüklenemedi. Veritabanı tablolarının (migration) uygulandığından emin
              olun.
            </div>
          ) : stores.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">Henüz kayıtlı mağaza yok.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {stores.map((store) => {
                const badge =
                  INTEGRATION_STATUS_BADGES[store.integration_status] ??
                  INTEGRATION_STATUS_BADGES.not_connected;
                return (
                  <Link
                    key={store.id}
                    href={`/dashboard/stores/${store.id}`}
                    className="block rounded-xl border border-slate-200 p-4 transition hover:border-teal-600"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{store.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{store.domain}</p>
                    <p className="mt-2 text-xs font-medium text-teal-700">
                      Ayarları ve önizlemeyi aç →
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
