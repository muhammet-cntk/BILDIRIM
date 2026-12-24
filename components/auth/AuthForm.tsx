'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface AuthFormProps {
  mode: 'login' | 'signup';
  supabaseConfigured: boolean;
}

export function AuthForm({ mode, supabaseConfigured }: AuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isSignup = mode === 'signup';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!supabaseConfigured) {
      setErrorMessage(
        'Supabase ortam değişkenleri henüz yapılandırılmamış. .env.local dosyasını kontrol edin.',
      );
      return;
    }

    if (!email.trim() || password.length < 6) {
      setErrorMessage('Geçerli bir e-posta adresi ve en az 6 karakterli şifre girin.');
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMessage(error.message);
          return;
        }
        if (data.session) {
          router.push('/dashboard');
          router.refresh();
        } else {
          setSuccessMessage(
            'Kayıt oluşturuldu. E-posta doğrulaması etkinse gelen kutunuzu kontrol edin, ardından giriş yapın.',
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('email not confirmed')) {
            setErrorMessage(
              'E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzdaki onay bağlantısına tıklayın veya Supabase Dashboard → Authentication → Users üzerinden onaylayın.',
            );
          } else {
            setErrorMessage('E-posta veya şifre hatalı.');
          }
          return;
        }
        router.push('/dashboard');
        router.refresh();
      }
    } catch {
      setErrorMessage('Kimlik doğrulama sırasında beklenmeyen bir hata oluştu.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <Link href="/" className="text-sm font-semibold text-teal-700 hover:underline">
          ← Ana sayfaya dön
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          {isSignup ? 'Hesap Oluştur' : 'Oturum Aç'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isSignup
            ? 'Mağazalarınızı ve sosyal kanıt bildirimlerinizi yönetmek için kayıt olun.'
            : 'Yönetim panelinize erişmek için hesap bilgilerinizle giriş yapın.'}
        </p>
      </div>

      {!supabaseConfigured && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          Supabase yapılandırması eksik. Yerel çalıştırma için <code>.env.example</code>{' '}
          dosyasını <code>.env.local</code> olarak kopyalayıp proje anahtarlarınızı ekleyin.
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800">
            E-posta adresi
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ornek@magazam.com"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-sm font-medium text-slate-800">
            Şifre
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="En az 6 karakter"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? 'İşlem yapılıyor...'
            : isSignup
              ? 'Kayıt Ol'
              : 'Giriş Yap'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {isSignup ? 'Zaten hesabınız var mı? ' : 'Henüz hesabınız yok mu? '}
        <Link
          href={isSignup ? '/login' : '/signup'}
          className="font-semibold text-teal-700 hover:underline"
        >
          {isSignup ? 'Oturum açın' : 'Hesap oluşturun'}
        </Link>
      </p>
    </div>
  );
}
