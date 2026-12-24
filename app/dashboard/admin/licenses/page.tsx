import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServiceRoleKey, isSupabaseConfigured } from '@/lib/env';
import { getLicensePlanConfig, isAdminEmail } from '@/lib/licensing/config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Store, StoreLicense } from '@/lib/types';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import {
  AdminLicensesTable,
  AdminStoreLicenseRow,
} from '@/components/dashboard/AdminLicensesTable';

export default async function AdminLicensesPage() {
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

  if (!isAdminEmail(user.email)) {
    return (
      <DashboardShell userEmail={user.email ?? null}>
        <section className="rounded-lg border border-red-200 bg-white p-6">
          <h1 className="text-base font-semibold text-neutral-900">Yönetici Yetkisi Gerekli</h1>
          <p className="mt-1 text-xs text-neutral-600">
            Bu ekran yalnızca <code>ADMIN_USER_EMAILS</code> ile yetkilendirilmiş yöneticilere
            açıktır.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-block text-xs font-medium text-teal-700 hover:underline"
          >
            ← Panele dön
          </Link>
        </section>
      </DashboardShell>
    );
  }

  if (!getServiceRoleKey()) {
    return (
      <DashboardShell userEmail={user.email ?? null}>
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-xs text-amber-950">
          <h1 className="text-base font-semibold">Sunucu Anahtarı Eksik</h1>
          <p className="mt-1">
            Yönetici lisans listesi için <code>SUPABASE_SERVICE_ROLE_KEY</code> gereklidir.
          </p>
        </section>
      </DashboardShell>
    );
  }

  const admin = createSupabaseAdminClient();
  const [{ data: storesData }, licensesResult] = await Promise.all([
    admin
      .from('stores')
      .select('id, name, domain, integration_status')
      .order('created_at', { ascending: false })
      .limit(100),
    admin.from('store_licenses').select('*'),
  ]);

  const stores =
    (storesData as Array<Pick<Store, 'id' | 'name' | 'domain' | 'integration_status'>> | null) ??
    [];
  const licenses =
    licensesResult && !licensesResult.error
      ? ((licensesResult.data as StoreLicense[] | null) ?? [])
      : [];

  const licenseMap = new Map(licenses.map((l) => [l.store_id, l]));
  const rows: AdminStoreLicenseRow[] = stores.map((store) => ({
    store,
    license: licenseMap.get(store.id) ?? null,
  }));

  return (
    <DashboardShell userEmail={user.email ?? null}>
      <div className="space-y-6">
        <div>
          <Link
            href="/dashboard"
            className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
          >
            ← Genel Bakış
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-neutral-900">
            Yönetici Lisans Yönetimi
          </h1>
          <p className="mt-0.5 text-xs text-neutral-500">
            Ödeme taleplerini inceleyin ve doğrulanan mağaza lisanslarını manuel olarak
            aktifleştirin.
          </p>
        </div>

        <AdminLicensesTable rows={rows} planConfig={getLicensePlanConfig()} />
      </div>
    </DashboardShell>
  );
}
