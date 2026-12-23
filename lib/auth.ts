import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import { Store } from '@/lib/types';

export interface AuthContext {
  userId: string;
  email: string | null;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}

export async function getAuthenticatedContext(): Promise<
  { ok: true; context: AuthContext } | { ok: false; response: NextResponse }
> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            'Supabase yapılandırılmamış. .env.local dosyasında NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY ayarlanmalıdır.',
        },
        { status: 503 },
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Oturum açmanız gerekiyor.' },
        { status: 401 },
      ),
    };
  }

  return {
    ok: true,
    context: {
      userId: user.id,
      email: user.email ?? null,
      supabase,
    },
  };
}

export async function requireStoreOwnership(
  storeId: string,
): Promise<
  | { ok: true; context: AuthContext; store: Store }
  | { ok: false; response: NextResponse }
> {
  const auth = await getAuthenticatedContext();
  if (!auth.ok) {
    return auth;
  }

  const { data: store, error } = await auth.context.supabase
    .from('stores')
    .select('*')
    .eq('id', storeId)
    .eq('owner_id', auth.context.userId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Mağaza bilgisi alınamadı.' },
        { status: 500 },
      ),
    };
  }

  if (!store) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Mağaza bulunamadı veya bu mağaza için yetkiniz yok.' },
        { status: 404 },
      ),
    };
  }

  return {
    ok: true,
    context: auth.context,
    store: store as Store,
  };
}
