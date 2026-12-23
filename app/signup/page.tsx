import { AuthForm } from '@/components/auth/AuthForm';
import { isSupabaseConfigured } from '@/lib/env';

export default function SignupPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <AuthForm mode="signup" supabaseConfigured={isSupabaseConfigured()} />
    </main>
  );
}
