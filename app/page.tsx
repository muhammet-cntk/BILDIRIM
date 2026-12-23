import Link from 'next/link';
import { Bell, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/env';

export default function HomePage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Sosyal Kanıt</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Giriş Yap
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-teal-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Başla
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="max-w-3xl">
          <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            E-Ticaret İçin Doğrulanabilir Sosyal Kanıt
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Gerçek mağaza olaylarından şeffaf ve rahatsız etmeyen bildirimler
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Sipariş, sepete ekleme, ürün inceleme ve kampanya olaylarını mağazanızda
            ziyaretçiyi yormadan gösterin. Sahte müşteri veya yapay satış verisi
            üretmeden, gizlilik odaklı maskeleme ile çalışır.
          </p>

          {!configured && (
            <div
              role="note"
              className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
            >
              <strong>Yerel Kurulum Notu:</strong> Supabase ortam değişkenleri henüz
              tanımlanmamış. Veritabanı ve oturum özelliklerini kullanmak için{' '}
              <code>.env.example</code> dosyasını <code>.env.local</code> olarak
              kopyalayıp Supabase bilgilerinizi girin.
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Yönetim Paneline Git
            </Link>
            <Link
              href="/signup"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              Ücretsiz Hesap Oluştur
            </Link>
          </div>
        </section>

        <section className="mt-14 grid gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <ShieldCheck className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold">Gizlilik ve Doğruluk</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Müşteri adları varsayılan olarak maskelenir (&quot;Ayşe K.&quot;). Demo
              verileri gerçek olaylarla karıştırılmaz.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <SlidersHorizontal className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold">Esnek Zamanlama</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              İlk gecikme, bildirim aralığı, oturum limiti, mobil görünürlük ve renk
              temasını mağaza bazında ayarlayın.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <Sparkles className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold">Hafif Storefront Scripti</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Asenkron yüklenir, sayfa kaydırmasını engellemez, klavye ve ekran
              okuyucularla uyumludur.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
