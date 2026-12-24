import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStoreOwnership } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';
import { getLicensePlanConfig } from '@/lib/licensing/config';
import { uuidSchema } from '@/lib/validation/public';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

const requestPaymentInfoSchema = z.object({
  note: z
    .string()
    .trim()
    .max(500, 'Talep notu en fazla 500 karakter olabilir.')
    .optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = requestPaymentInfoSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Geçersiz talep verisi.', issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const plan = getLicensePlanConfig();
  const nowIso = new Date().toISOString();

  const { data: existing } = await ownership.context.supabase
    .from('store_licenses')
    .select('store_id, status')
    .eq('store_id', storeId)
    .maybeSingle();

  if (existing) {
    const { data: updated, error } = await ownership.context.supabase
      .from('store_licenses')
      .update({
        payment_request_note: parsed.data.note || null,
        payment_requested_at: nowIso,
      })
      .eq('store_id', storeId)
      .select('*')
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: 'Ödeme bilgisi talebi kaydedilemedi.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ license: updated });
  }

  const { data: inserted, error: insertError } = await ownership.context.supabase
    .from('store_licenses')
    .insert({
      store_id: storeId,
      status: 'pending',
      plan_name: plan.planName,
      price_try: plan.priceTry,
      duration_days: plan.durationDays,
      payment_request_note: parsed.data.note || null,
      payment_requested_at: nowIso,
    })
    .select('*')
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: 'Ödeme bilgisi talebi oluşturulamadı.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ license: inserted }, { status: 201 });
}
