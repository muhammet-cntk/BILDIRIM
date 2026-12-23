import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';
import { uuidSchema } from '@/lib/validation/public';
import { createEventSchema } from '@/lib/validation/events';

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

  const { data: events, error } = await ownership.context.supabase
    .from('store_events')
    .select('*')
    .eq('store_id', storeId)
    .order('occurred_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: 'Mağaza olayları yüklenemedi.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ events: events ?? [] });
}

export async function POST(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createEventSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Olay verisi doğrulanamadı.',
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const { event_type, source, occurred_at, payload } = parsed.data;

  // Manual campaign/announcements can be verified by the store owner; demo events stay clearly tagged as demo.
  const verified = source === 'demo' || event_type === 'campaign';

  const { data: event, error } = await ownership.context.supabase
    .from('store_events')
    .insert({
      store_id: storeId,
      provider_event_id: null,
      event_type,
      source,
      verified,
      occurred_at: occurred_at ?? new Date().toISOString(),
      payload,
    })
    .select('*')
    .single();

  if (error || !event) {
    return NextResponse.json(
      { error: 'Olay kaydedilemedi.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ event }, { status: 201 });
}
