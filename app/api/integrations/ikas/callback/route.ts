import { NextResponse } from 'next/server';
import { APP_SCOPES } from '@ikas/admin-api-client';
import { getAuthenticatedContext, requireStoreOwnership } from '@/lib/auth';
import { getAppBaseUrl, getServiceRoleKey } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { encryptToken } from '@/lib/security/token-crypto';
import {
  exchangeIkasAuthorizationCode,
  fetchAndVerifyIkasIdentity,
  getIkasOAuthConfig,
  hashOAuthState,
  isValidIkasStoreName,
} from '@/lib/integrations/ikas/oauth';

interface ConsumedOAuthState {
  id: string;
  store_id: string;
  user_id: string;
  provider: string;
  store_domain_hint: string | null;
}

export async function GET(request: Request) {
  const config = getIkasOAuthConfig();
  if (!config || !getServiceRoleKey()) {
    return NextResponse.json(
      {
        error:
          'ikas OAuth yapılandırması veya sunucu şifreleme anahtarı eksik. Bağlantı tamamlanamıyor.',
      },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const code = (searchParams.get('code') ?? '').trim();
  const state = (searchParams.get('state') ?? '').trim();
  const storeName = (searchParams.get('storeName') ?? '').trim().toLowerCase();

  if (!code || !state || !isValidIkasStoreName(storeName)) {
    return NextResponse.json(
      { error: 'Eksik veya geçersiz OAuth callback parametreleri.' },
      { status: 400 },
    );
  }

  const auth = await getAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const admin = createSupabaseAdminClient();
  const stateHash = hashOAuthState(state);

  const { data: consumedRows, error: stateError } = await admin.rpc(
    'consume_oauth_state_tx',
    { p_state_hash: stateHash },
  );

  const stateRow = Array.isArray(consumedRows)
    ? (consumedRows[0] as ConsumedOAuthState | undefined)
    : undefined;

  if (stateError || !stateRow) {
    return NextResponse.json(
      { error: 'OAuth state geçersiz, süresi dolmuş veya daha önce kullanılmış.' },
      { status: 403 },
    );
  }

  if (stateRow.user_id !== auth.context.userId || stateRow.provider !== 'ikas') {
    return NextResponse.json(
      { error: 'OAuth state mevcut kullanıcı veya sağlayıcı ile eşleşmiyor.' },
      { status: 403 },
    );
  }

  if (stateRow.store_domain_hint && stateRow.store_domain_hint !== storeName) {
    return NextResponse.json(
      { error: 'OAuth callback mağaza adı beklenen mağaza ile eşleşmiyor.' },
      { status: 403 },
    );
  }

  const ownership = await requireStoreOwnership(stateRow.store_id);
  if (!ownership.ok) return ownership.response;

  const tokenResult = await exchangeIkasAuthorizationCode({
    code,
    storeName,
    config,
  });

  if (!tokenResult.ok) {
    return NextResponse.json(
      { error: 'ikas yetkilendirme kodu geçerli bir erişim anahtarına dönüştürülemedi.' },
      { status: tokenResult.status },
    );
  }

  const tokenData = tokenResult.data;
  const identity = await fetchAndVerifyIkasIdentity({
    accessToken: tokenData.access_token,
    expectedStoreName: storeName,
  });

  if (!identity.ok) {
    return NextResponse.json({ error: identity.error }, { status: identity.status });
  }

  const bindingContext = { storeId: ownership.store.id, provider: 'ikas' };
  const encryptedAccess = encryptToken(tokenData.access_token, bindingContext);
  const encryptedRefresh = tokenData.refresh_token
    ? encryptToken(tokenData.refresh_token, bindingContext)
    : null;

  const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

  const scopes = tokenData.scope
    ? tokenData.scope.split(/\s+/).filter(Boolean)
    : [APP_SCOPES.READ_ORDERS];

  const { error: upsertError } = await admin.rpc('upsert_store_integration_tx', {
    p_store_id: ownership.store.id,
    p_provider: 'ikas',
    p_external_merchant_id: identity.merchantId,
    p_external_store_name: identity.resolvedStoreName,
    p_authorized_app_id: identity.authorizedAppId,
    p_scopes: scopes,
    p_status: 'connected',
    p_token_type: tokenData.token_type,
    p_access_token_encrypted: encryptedAccess.envelope,
    p_refresh_token_encrypted: encryptedRefresh ? encryptedRefresh.envelope : null,
    p_token_expires_at: expiresAt,
    p_token_key_version: encryptedAccess.keyVersion,
  });

  if (upsertError) {
    return NextResponse.json(
      { error: 'Entegrasyon bilgileri güvenli şekilde kaydedilemedi.' },
      { status: 500 },
    );
  }

  const appBase = getAppBaseUrl().replace(/\/+$/, '');
  return NextResponse.redirect(
    `${appBase}/dashboard/stores/${ownership.store.id}?integration=connected`,
    { status: 302 },
  );
}
