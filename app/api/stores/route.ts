import { NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/auth';
import { getServiceRoleKey } from '@/lib/env';
import { parseJsonBody } from '@/lib/http';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createStoreSchema } from '@/lib/validation/store';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { createDemoEventsForStore } from '@/lib/integrations/demo-adapter';

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { data: stores, error } = await auth.context.supabase
    .from('stores')
    .select('*')
    .eq('owner_id', auth.context.userId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: 'Mağazalar yüklenirken bir hata oluştu.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ stores: stores ?? [] });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createStoreSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Doğrulama hatası.',
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  // Newly created stores can only start in demo or not_connected;
  // live connected status is only granted after server-verified OAuth callback.
  const safeStatus =
    input.integration_provider === 'demo' ? 'demo' : 'not_connected';

  // External providers (e.g. 'ikas') are blocked for direct 'authenticated' JWT inserts
  // by protect_stores_integration_columns() trigger (SQLSTATE P0001).
  // Use service_role client on the server after verifying authenticated userId and safeStatus.
  const requiresAdminInsert =
    input.integration_provider !== 'none' && input.integration_provider !== 'demo';

  if (requiresAdminInsert && !getServiceRoleKey()) {
    return NextResponse.json(
      {
        error:
          'Harici entegrasyon sağlayıcısı ile mağaza oluşturmak için sunucu yapılandırması (SUPABASE_SERVICE_ROLE_KEY) eksik.',
      },
      { status: 503 },
    );
  }

  const storeDbClient = requiresAdminInsert
    ? createSupabaseAdminClient()
    : auth.context.supabase;

  const { data: store, error: insertError } = await storeDbClient
    .from('stores')
    .insert({
      owner_id: auth.context.userId,
      name: input.name,
      domain: input.domain,
      timezone: input.timezone,
      currency: input.currency,
      integration_provider: input.integration_provider,
      integration_status: safeStatus,
    })
    .select('*')
    .single();

  if (insertError || !store) {
    console.error('[POST /api/stores] store insert failed', {
      code: insertError?.code ?? null,
      message: insertError?.message ?? null,
    });
    return NextResponse.json(
      { error: 'Mağaza oluşturulamadı.' },
      { status: 500 },
    );
  }

  const cleanupCreatedStore = async () => {
    const { error: cleanupError } = await auth.context.supabase
      .from('stores')
      .delete()
      .eq('id', store.id)
      .eq('owner_id', auth.context.userId);
    return cleanupError;
  };

  const { error: settingsError } = await auth.context.supabase
    .from('notification_settings')
    .insert({
      store_id: store.id,
      ...DEFAULT_NOTIFICATION_SETTINGS,
    });

  if (settingsError) {
    const cleanupError = await cleanupCreatedStore();
    return NextResponse.json(
      {
        error: cleanupError
          ? 'Varsayılan bildirim ayarları oluşturulamadı ve geçici mağaza kaydı temizlenemedi.'
          : 'Varsayılan bildirim ayarları oluşturulamadı.',
      },
      { status: 500 },
    );
  }

  if (safeStatus === 'demo') {
    const demoEvents = createDemoEventsForStore().map((event) => ({
      store_id: store.id,
      ...event,
    }));
    const { error: eventsError } = await auth.context.supabase
      .from('store_events')
      .insert(demoEvents);
    if (eventsError) {
      const cleanupError = await cleanupCreatedStore();
      return NextResponse.json(
        {
          error: cleanupError
            ? 'Demo olayları oluşturulamadı ve geçici mağaza kaydı temizlenemedi.'
            : 'Demo olayları oluşturulamadı.',
        },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ store }, { status: 201 });
}
