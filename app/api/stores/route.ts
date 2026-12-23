import { NextResponse } from 'next/server';
import { getAuthenticatedContext } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';
import { createStoreSchema } from '@/lib/validation/store';
import { DEFAULT_NOTIFICATION_SETTINGS } from '@/lib/validation/settings';
import { createDemoEventsForStore } from '@/lib/integrations/demo-adapter';
import { getIntegrationMetadata } from '@/lib/integrations/registry';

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
  const providerMeta = getIntegrationMetadata(input.integration_provider);

  // Never mark an unconfigured external provider as connected.
  const safeStatus =
    input.integration_provider === 'demo'
      ? 'demo'
      : providerMeta.configured
        ? input.integration_status
        : 'not_connected';

  const { data: store, error: insertError } = await auth.context.supabase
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
    return NextResponse.json(
      { error: 'Mağaza oluşturulamadı.' },
      { status: 500 },
    );
  }

  await auth.context.supabase.from('notification_settings').insert({
    store_id: store.id,
    ...DEFAULT_NOTIFICATION_SETTINGS,
  });

  if (safeStatus === 'demo') {
    const demoEvents = createDemoEventsForStore().map((event) => ({
      store_id: store.id,
      ...event,
    }));
    await auth.context.supabase.from('store_events').insert(demoEvents);
  }

  return NextResponse.json({ store }, { status: 201 });
}
