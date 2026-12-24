import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { getServiceRoleKey } from '@/lib/env';
import { parseJsonBody } from '@/lib/http';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { uuidSchema } from '@/lib/validation/public';
import { updateStoreSchema } from '@/lib/validation/store';
import { resolveIntegrationPatchState } from '@/lib/integrations/status';
import { createDemoEventsForStore } from '@/lib/integrations/demo-adapter';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  return NextResponse.json({ store: ownership.store });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = updateStoreSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Doğrulama hatası.',
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const updates = { ...parsed.data };
  const integrationFieldsTouched =
    updates.integration_provider !== undefined ||
    updates.integration_status !== undefined;

  if (integrationFieldsTouched) {
    const resolved = resolveIntegrationPatchState({
      currentProvider: ownership.store.integration_provider,
      currentStatus: ownership.store.integration_status,
      requestedProvider: updates.integration_provider,
      requestedStatus: updates.integration_status,
    });
    updates.integration_provider = resolved.integration_provider;
    updates.integration_status = resolved.integration_status;
  }

  // Integration columns are protected from direct user JWT updates at SQL level;
  // fail closed if integration fields are touched without service_role configuration.
  if (integrationFieldsTouched && !getServiceRoleKey()) {
    return NextResponse.json(
      {
        error:
          'Entegrasyon durumu güncellemesi için sunucu yapılandırması (SUPABASE_SERVICE_ROLE_KEY) eksik.',
      },
      { status: 503 },
    );
  }

  const dbClient = integrationFieldsTouched
    ? createSupabaseAdminClient()
    : ownership.context.supabase;

  const { data: updatedStore, error } = await dbClient
    .from('stores')
    .update(updates)
    .eq('id', storeId)
    .eq('owner_id', ownership.context.userId)
    .select('*')
    .single();

  if (error || !updatedStore) {
    return NextResponse.json(
      { error: 'Mağaza güncellenemedi.' },
      { status: 500 },
    );
  }

  if (updates.integration_status === 'demo') {
    const { count } = await ownership.context.supabase
      .from('store_events')
      .select('id', { count: 'exact', head: true })
      .eq('store_id', storeId)
      .eq('source', 'demo');

    if (!count || count === 0) {
      const demoEvents = createDemoEventsForStore().map((event) => ({
        store_id: storeId,
        ...event,
      }));
      await ownership.context.supabase.from('store_events').insert(demoEvents);
    }
  }

  return NextResponse.json({ store: updatedStore });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const { error } = await ownership.context.supabase
    .from('stores')
    .delete()
    .eq('id', storeId)
    .eq('owner_id', ownership.context.userId);

  if (error) {
    return NextResponse.json(
      { error: 'Mağaza silinemedi.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ deleted: true });
}
