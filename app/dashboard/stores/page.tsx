import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { CreateStoreForm } from '@/components/dashboard/CreateStoreForm';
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

  const { data: storesData } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false });

  const stores = (storesData as Store[] | null) ?? [];

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mağazalar</h1>
          <p className="text-sm text-slate-600">
            Yalnızca sahibi olduğunuz mağazalar listelenir.
          </p>
        </div>

        <CreateStoreForm />

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Mevcut Mağazalar</h2>
          {stores.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">Henüz kayıtlı mağaza yok.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {stores.map((store) => (
                <Link
                  key={store.id}
                  href={`/dashboard/stores/${store.id}`}
                  className="block rounded-xl border border-slate-200 p-4 transition hover:border-teal-600"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">{store.name}</h3>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {store.integration_status === 'demo' ? 'Demo' : 'Bağlı Değil'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{store.domain}</p>
                  <p className="mt-2 text-xs font-medium text-teal-700">
                    Ayarları ve önizlemeyi aç →
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
