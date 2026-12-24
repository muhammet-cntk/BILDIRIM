import { NextResponse } from 'next/server';
import { WebhookScope } from '@ikas/admin-api-client';
import { getServiceRoleKey, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { parseJsonBody } from '@/lib/http';
import {
  extractSafeOrderPayload,
  getIkasWebhookSecret,
  ikasAppDeletedDataSchema,
  ikasOrderDataSchema,
  ikasWebhookEnvelopeSchema,
  verifyIkasWebhookSignature,
} from '@/lib/integrations/ikas/webhook';

const MAX_WEBHOOK_BYTES = 131_072; // 128 KB

export async function POST(request: Request) {
  const clientSecret = getIkasWebhookSecret();
  if (!clientSecret || !isSupabaseConfigured() || !getServiceRoleKey()) {
    return NextResponse.json(
      { error: 'ikas webhook yapılandırması sunucuda hazır değil.' },
      { status: 503 },
    );
  }

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return NextResponse.json(
      { error: 'Desteklenmeyen Content-Type; application/json bekleniyor.' },
      { status: 415 },
    );
  }

  const parsedBody = await parseJsonBody(request, MAX_WEBHOOK_BYTES);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const envelopeResult = ikasWebhookEnvelopeSchema.safeParse(parsedBody.data);
  if (!envelopeResult.success) {
    return NextResponse.json(
      { error: 'Geçersiz ikas webhook zarfı.' },
      { status: 400 },
    );
  }

  const envelope = envelopeResult.data;

  // Verify HMAC-SHA256 signature over envelope.data BEFORE trusting or persisting anything.
  if (!verifyIkasWebhookSignature(envelope.data, envelope.signature, clientSecret)) {
    return NextResponse.json(
      { error: 'Geçersiz webhook imzası.' },
      { status: 401 },
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: integration, error: lookupError } = await admin
    .from('store_integrations')
    .select('id, store_id, authorized_app_id, status')
    .eq('provider', 'ikas')
    .eq('external_merchant_id', envelope.merchantId)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json(
      { error: 'Mağaza entegrasyonu sorgulanamadı.' },
      { status: 500 },
    );
  }

  if (!integration) {
    return NextResponse.json(
      { error: 'Bilinmeyen ikas mağazası.' },
      { status: 404 },
    );
  }

  if (
    integration.authorized_app_id &&
    integration.authorized_app_id !== envelope.authorizedAppId
  ) {
    return NextResponse.json(
      { error: 'Yetkili uygulama kimliği eşleşmiyor.' },
      { status: 403 },
    );
  }

  let innerJson: unknown;
  try {
    innerJson = JSON.parse(envelope.data);
  } catch {
    return NextResponse.json(
      { error: 'Webhook data alanı geçerli JSON değil.' },
      { status: 400 },
    );
  }

  if (envelope.scope === WebhookScope.APP_DELETED) {
    const appDeleted = ikasAppDeletedDataSchema.safeParse(innerJson);
    if (!appDeleted.success) {
      return NextResponse.json(
        { error: 'Geçersiz app/deleted payload.' },
        { status: 400 },
      );
    }

    const { error: disconnectError } = await admin.rpc(
      'disconnect_store_integration_tx',
      {
        p_store_id: integration.store_id,
        p_provider: 'ikas',
      },
    );

    if (disconnectError) {
      return NextResponse.json(
        { error: 'Entegrasyon temizlenemedi.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ received: true, disconnected: true });
  }

  if (envelope.scope === WebhookScope.ORDER_UPDATED) {
    return NextResponse.json({ received: true, ignored: 'order_updated' });
  }

  if (envelope.scope === WebhookScope.ORDER_CREATED) {
    if (integration.status !== 'connected') {
      return NextResponse.json(
        { error: 'Mağaza entegrasyonu aktif değil.' },
        { status: 403 },
      );
    }

    const orderResult = ikasOrderDataSchema.safeParse(innerJson);
    if (!orderResult.success) {
      return NextResponse.json(
        { error: 'Geçersiz sipariş webhook payload.' },
        { status: 400 },
      );
    }

    const order = orderResult.data;
    const safePayload = extractSafeOrderPayload(order);
    const occurredAt =
      order.orderedAt || order.createdAt || envelope.createdAt || new Date().toISOString();

    const { error: upsertError } = await admin
      .from('store_events')
      .upsert(
        {
          store_id: integration.store_id,
          provider_event_id: envelope.id,
          event_type: 'order_completed',
          source: 'provider',
          verified: true,
          occurred_at: occurredAt,
          payload: safePayload,
        },
        {
          onConflict: 'store_id,provider_event_id',
          ignoreDuplicates: true,
        },
      );

    if (upsertError) {
      return NextResponse.json(
        { error: 'Sipariş olayı kaydedilemedi.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true, ignored: 'unsupported_scope' });
}
