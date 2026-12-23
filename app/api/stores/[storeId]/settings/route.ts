import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';
import { uuidSchema } from '@/lib/validation/public';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  notificationSettingsSchema,
} from '@/lib/validation/settings';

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

  const { data: settings, error } = await ownership.context.supabase
    .from('notification_settings')
    .select('*')
    .eq('store_id', storeId)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Bildirim ayarları yüklenemedi.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    settings: settings ?? {
      store_id: storeId,
      ...DEFAULT_NOTIFICATION_SETTINGS,
      updated_at: new Date().toISOString(),
    },
  });
}

export async function PUT(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = notificationSettingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Bildirim ayarları doğrulanamadı.',
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { data: settings, error } = await ownership.context.supabase
    .from('notification_settings')
    .upsert(
      {
        store_id: storeId,
        ...parsed.data,
      },
      { onConflict: 'store_id' },
    )
    .select('*')
    .single();

  if (error || !settings) {
    return NextResponse.json(
      { error: 'Bildirim ayarları kaydedilemedi.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ settings });
}
