import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { getServiceRoleKey } from '@/lib/env';
import { getIkasOAuthConfig } from '@/lib/integrations/ikas/oauth';
import { fetchIkasCatalogProducts } from '@/lib/integrations/ikas/products';
import { decryptToken } from '@/lib/security/token-crypto';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { uuidSchema } from '@/lib/validation/public';
import { StoreProduct } from '@/lib/types';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const { store } = ownership;
  if (store.integration_provider !== 'ikas' || store.integration_status !== 'connected') {
    return NextResponse.json(
      {
        error:
          'Ürün kataloğu senkronizasyonu için aktif bir ikas mağaza bağlantısı gereklidir.',
      },
      { status: 400 },
    );
  }

  if (!getServiceRoleKey() || getIkasOAuthConfig() === null) {
    return NextResponse.json(
      { error: 'Sunucu ikas entegrasyon yapılandırması eksik.' },
      { status: 503 },
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: integration, error: intError } = await admin
    .from('store_integrations')
    .select('access_token_encrypted, status')
    .eq('store_id', storeId)
    .eq('provider', 'ikas')
    .maybeSingle();

  if (
    intError ||
    !integration ||
    integration.status !== 'connected' ||
    !integration.access_token_encrypted
  ) {
    return NextResponse.json(
      { error: 'Doğrulanmış ikas erişim belirteci bulunamadı.' },
      { status: 400 },
    );
  }

  let accessToken: string;
  try {
    accessToken = decryptToken(integration.access_token_encrypted, {
      storeId,
      provider: 'ikas',
    });
  } catch {
    return NextResponse.json(
      { error: 'ikas erişim belirteci çözülemedi.' },
      { status: 500 },
    );
  }

  const catalogRes = await fetchIkasCatalogProducts({
    accessToken,
    storeDomain: store.domain,
  });

  if (!catalogRes.ok) {
    return NextResponse.json(
      { error: catalogRes.error },
      { status: catalogRes.status },
    );
  }

  const syncedAt = new Date().toISOString();

  const { data: existingRows } = await ownership.context.supabase
    .from('store_products')
    .select('external_product_id, is_promoted')
    .eq('store_id', storeId);

  const existingPromotedMap = new Map<string, boolean>(
    ((existingRows as Array<{ external_product_id: string; is_promoted: boolean }> | null) ?? []).map(
      (row) => [row.external_product_id, row.is_promoted],
    ),
  );

  if (catalogRes.products.length > 0) {
    const upsertRows = catalogRes.products.map((product) => ({
      store_id: storeId,
      external_product_id: product.external_product_id,
      title: product.title,
      category: product.category,
      image_url: product.image_url,
      product_url: product.product_url,
      is_promoted: existingPromotedMap.get(product.external_product_id) ?? true,
      synced_at: syncedAt,
    }));

    const { error: upsertError } = await ownership.context.supabase
      .from('store_products')
      .upsert(upsertRows, { onConflict: 'store_id,external_product_id' });

    if (upsertError) {
      return NextResponse.json(
        { error: 'Senkronize edilen ürünler kaydedilemedi.' },
        { status: 500 },
      );
    }
  }

  const { data: updatedProducts } = await ownership.context.supabase
    .from('store_products')
    .select('*')
    .eq('store_id', storeId)
    .order('synced_at', { ascending: false });

  const products = (updatedProducts as StoreProduct[] | null) ?? [];

  return NextResponse.json({
    syncedCount: catalogRes.products.length,
    lastSyncedAt: syncedAt,
    products,
  });
}
