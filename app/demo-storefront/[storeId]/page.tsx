import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/validation/public';
import { Store } from '@/lib/types';
import { DemoStorefrontWidgetLoader } from '@/components/demo/DemoStorefrontWidgetLoader';

interface DemoStorefrontPageProps {
  params: Promise<{ storeId: string }>;
}

const SAMPLE_PRODUCTS = [
  {
    id: 'p1',
    title: 'Organik Pamuklu Oversize Sweatshirt',
    price: '899 TL',
    category: 'Yeni Sezon',
  },
  {
    id: 'p2',
    title: 'Keten Rahat Kesim Gömlek',
    price: '1.150 TL',
    category: 'Çok Satan',
  },
  {
    id: 'p3',
    title: 'El Yapımı Deri Kartlık',
    price: '480 TL',
    category: 'Aksesuar',
  },
];

export default async function DemoStorefrontPage({ params }: DemoStorefrontPageProps) {
  if (!isSupabaseConfigured()) {
    redirect('/dashboard');
  }

  const { storeId } = await params;
  if (!uuidSchema.safeParse(storeId).success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: storeData } = await supabase
    .from('stores')
    .select('*')
    .eq('id', storeId)
    .eq('owner_id', user.id)
    .maybeSingle();

  if (!storeData) {
    notFound();
  }

  const store = storeData as Store;
  const isDemo = store.integration_status === 'demo';
  const isConnected = store.integration_status === 'connected';

  const [{ data: settingsData }, { count: eligibleEventCount }] = await Promise.all([
    supabase
      .from('notification_settings')
      .select('enabled, initial_delay_seconds')
      .eq('store_id', store.id)
      .maybeSingle(),
    isDemo
      ? supabase
          .from('store_events')
          .select('id', { count: 'exact', head: true })
          .eq('store_id', store.id)
          .eq('source', 'demo')
      : isConnected
        ? supabase
            .from('store_events')
            .select('id', { count: 'exact', head: true })
            .eq('store_id', store.id)
            .neq('source', 'demo')
            .eq('verified', true)
        : Promise.resolve({ count: 0 }),
  ]);

  const notificationsEnabled = settingsData?.enabled ?? true;
  const initialDelaySeconds = settingsData?.initial_delay_seconds ?? 4;
  const hasEligibleEvents = (eligibleEventCount ?? 0) > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-950">
              Demo Storefront
            </span>
            <span>
              {isDemo
                ? 'Gerçek widget (/embed/social-proof.js) çalışıyor. Demo bildirimleri açıkça Demo etiketi taşır ve gösterimler analitiğe kaydedilir.'
                : isConnected
                  ? 'Gerçek widget (/embed/social-proof.js) canlı mağaza ayarlarıyla çalışıyor.'
                  : 'Mağaza Bağlı Değil durumunda olduğu için widget bildirim göstermez. Panelden Demo Modunu açabilirsiniz.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <DemoStorefrontWidgetLoader storeId={store.id} />
            <Link
              href={`/dashboard/stores/${store.id}?tab=analytics`}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Panele ve Analitiğe Dön</span>
            </Link>
          </div>
        </div>
      </div>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-base font-bold text-slate-900">{store.name}</p>
            <p className="text-xs text-slate-500">{store.domain}</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <ShoppingBag className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Örnek Mağaza Vitrini</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        {!notificationsEnabled && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
          >
            <strong>Bildirimler şu anda kapalı:</strong> Paneldeki{' '}
            <Link href={`/dashboard/stores/${store.id}?tab=design`} className="underline">
              Bildirim Tasarımı
            </Link>{' '}
            bölümünden &quot;Aktif&quot; seçeneğini açıp kaydedin, ardından sayfayı yenileyin.
          </div>
        )}

        {(isDemo || isConnected) && notificationsEnabled && !hasEligibleEvents && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-slate-300 bg-white p-4 text-xs text-slate-700"
          >
            <strong>Gösterilecek olay henüz yok:</strong>{' '}
            {isDemo
              ? 'Demo Modu aktif ancak örnek olay bulunamadı. Entegrasyon kartından Demo Modunu kapatıp yeniden etkinleştirerek örnek olayları oluşturabilirsiniz.'
              : 'Mağazanızdan henüz doğrulanmış olay gelmedi. Test için Demo Modunu açabilir veya panelden kampanya duyurusu ekleyebilirsiniz.'}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Öne Çıkan Ürünler</h1>
          <p className="mt-1 text-xs text-slate-600">
            Ayarladığınız ilk gecikme süresi ({initialDelaySeconds} sn) dolduğunda sosyal kanıt
            bildirimi bu sayfada gerçek embed widget üzerinden görünecektir.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {SAMPLE_PRODUCTS.map((product) => (
              <article
                key={product.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex h-32 items-center justify-center rounded-lg bg-slate-200 text-xs font-medium text-slate-500">
                  Ürün Görseli
                </div>
                <span className="mt-3 inline-block rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {product.category}
                </span>
                <h2 className="mt-1.5 text-sm font-semibold text-slate-900">
                  {product.title}
                </h2>
                <p className="mt-1 text-sm font-bold text-teal-800">{product.price}</p>
              </article>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
