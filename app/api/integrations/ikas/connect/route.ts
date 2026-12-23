import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { getServiceRoleKey } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { uuidSchema } from '@/lib/validation/public';
import {
  buildIkasAuthorizeUrl,
  getIkasOAuthConfig,
  hashOAuthState,
  isValidIkasStoreName,
} from '@/lib/integrations/ikas/oauth';

const STATE_TTL_MS = 10 * 60 * 1000;

export async function GET(request: Request) {
  const config = getIkasOAuthConfig();
  if (!config || !getServiceRoleKey()) {
    return NextResponse.json(
      {
        error:
          'ikas OAuth yapılandırması veya sunucu şifreleme anahtarı eksik. Bağlantı başlatılamıyor.',
      },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get('storeId') ?? '';
  const storeName = (searchParams.get('storeName') ?? '').trim().toLowerCase();

  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  if (!isValidIkasStoreName(storeName)) {
    return NextResponse.json(
      { error: 'Geçerli bir ikas mağaza alt alan adı (storeName) girin.' },
      { status: 400 },
    );
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const rawState = randomBytes(32).toString('hex');
  const stateHash = hashOAuthState(rawState);
  const expiresAt = new Date(Date.now() + STATE_TTL_MS).toISOString();

  const admin = createSupabaseAdminClient();
  const { error: insertError } = await admin.from('oauth_states').insert({
    state_hash: stateHash,
    store_id: ownership.store.id,
    user_id: ownership.context.userId,
    provider: 'ikas',
    store_domain_hint: storeName,
    expires_at: expiresAt,
  });

  if (insertError) {
    return NextResponse.json(
      { error: 'OAuth güvenlik durumu kaydedilemedi.' },
      { status: 500 },
    );
  }

  const authorizeUrl = buildIkasAuthorizeUrl({
    storeName,
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    state: rawState,
  });

  return NextResponse.redirect(authorizeUrl, { status: 302 });
}
