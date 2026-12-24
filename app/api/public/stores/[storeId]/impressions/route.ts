import { NextResponse } from 'next/server';
import { getServiceRoleKey, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { parseJsonBody } from '@/lib/http';
import { checkRateLimit } from '@/lib/security/rate-limit';
import {
  buildStorefrontCorsHeaders,
  isOriginAllowedForStore,
} from '@/lib/security/cors';
import { hashSessionId } from '@/lib/security/hash';
import { recordImpressionSchema, uuidSchema } from '@/lib/validation/public';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function OPTIONS(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success || !isSupabaseConfigured() || !getServiceRoleKey()) {
    return new NextResponse(null, { status: 204 });
  }

  const admin = createSupabaseAdminClient();
  const { data: store } = await admin
    .from('stores')
    .select('domain')
    .eq('id', storeId)
    .maybeSingle();

  const headers = store
    ? buildStorefrontCorsHeaders(request.headers.get('origin'), store.domain)
    : { Vary: 'Origin' };

  return new NextResponse(null, { status: 204, headers });
}

export async function POST(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const rate = checkRateLimit(`public-imp:${storeId}`, 180, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'İstek sınırı aşıldı.' }, { status: 429 });
  }

  if (!isSupabaseConfigured() || !getServiceRoleKey()) {
    return NextResponse.json(
      { error: 'Sunucu veritabanı bağlantısı yapılandırılmamış.' },
      { status: 503 },
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: store } = await admin
    .from('stores')
    .select('id, domain')
    .eq('id', storeId)
    .maybeSingle();

  if (!store) {
    return NextResponse.json({ error: 'Mağaza bulunamadı.' }, { status: 404 });
  }

  const origin = request.headers.get('origin');
  const corsHeaders = buildStorefrontCorsHeaders(origin, store.domain);

  if (!isOriginAllowedForStore(origin, store.domain)) {
    return NextResponse.json(
      { error: 'Bu origin için erişim izinli değil.' },
      { status: 403, headers: corsHeaders },
    );
  }

  const body = await parseJsonBody(request, 4_096);
  if (!body.ok) {
    return NextResponse.json(
      { error: 'Geçersiz istek gövdesi.' },
      { status: body.response.status, headers: corsHeaders },
    );
  }

  const parsed = recordImpressionSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Gösterim verisi doğrulanamadı.' },
      { status: 400, headers: corsHeaders },
    );
  }

  const sessionHash = hashSessionId(parsed.data.sessionId, storeId);

  if (parsed.data.eventId) {
    const { data: event } = await admin
      .from('store_events')
      .select('id')
      .eq('id', parsed.data.eventId)
      .eq('store_id', storeId)
      .eq('verified', true)
      .maybeSingle();

    if (!event) {
      return NextResponse.json(
        { error: 'Olay bulunamadı.' },
        { status: 404, headers: corsHeaders },
      );
    }

    const { error: insertError } = await admin
      .from('notification_impressions')
      .insert({
        store_id: storeId,
        event_id: parsed.data.eventId,
        session_id_hash: sessionHash,
      });

    if (insertError) {
      return NextResponse.json(
        { error: 'Gösterim kaydedilemedi.' },
        { status: 500, headers: corsHeaders },
      );
    }

    return NextResponse.json({ recorded: true }, { status: 201, headers: corsHeaders });
  }

  const productId = parsed.data.productId;
  if (!productId) {
    return NextResponse.json(
      { error: 'Olay veya ürün kimliği zorunludur.' },
      { status: 400, headers: corsHeaders },
    );
  }

  const { data: product } = await admin
    .from('store_products')
    .select('id')
    .eq('id', productId)
    .eq('store_id', storeId)
    .eq('is_promoted', true)
    .maybeSingle();

  if (!product) {
    return NextResponse.json(
      { error: 'Ürün bulunamadı.' },
      { status: 404, headers: corsHeaders },
    );
  }

  const { error: insertError } = await admin
    .from('notification_impressions')
    .insert({
      store_id: storeId,
      product_id: productId,
      session_id_hash: sessionHash,
    });

  if (insertError) {
    return NextResponse.json(
      { error: 'Gösterim kaydedilemedi.' },
      { status: 500, headers: corsHeaders },
    );
  }

  return NextResponse.json({ recorded: true }, { status: 201, headers: corsHeaders });
}
