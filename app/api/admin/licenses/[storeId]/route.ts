import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedContext } from '@/lib/auth';
import { getServiceRoleKey } from '@/lib/env';
import { parseJsonBody } from '@/lib/http';
import { getLicensePlanConfig, isAdminEmail } from '@/lib/licensing/config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { uuidSchema } from '@/lib/validation/public';

interface RouteContext {
  params: Promise<{ storeId: string }>;
}

const adminLicensePatchSchema = z.object({
  action: z.enum(['activate', 'expire']),
  durationDays: z.number().int().min(30).max(1095).optional(),
  priceTry: z.number().int().min(1).max(1_000_000).optional(),
});

export async function PATCH(request: Request, context: RouteContext) {
  const { storeId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success) {
    return NextResponse.json({ error: 'Geçersiz mağaza kimliği.' }, { status: 400 });
  }

  const auth = await getAuthenticatedContext();
  if (!auth.ok) return auth.response;

  if (!isAdminEmail(auth.context.email)) {
    return NextResponse.json(
      { error: 'Bu işlem için yönetici yetkisi gereklidir.' },
      { status: 403 },
    );
  }

  if (!getServiceRoleKey()) {
    return NextResponse.json(
      { error: 'Sunucu veritabanı yapılandırması eksik.' },
      { status: 503 },
    );
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = adminLicensePatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Geçersiz lisans işlem verisi.', issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const admin = createSupabaseAdminClient();
  const plan = getLicensePlanConfig();
  const now = new Date();
  const nowIso = now.toISOString();

  if (parsed.data.action === 'activate') {
    const durationDays = parsed.data.durationDays ?? plan.durationDays;
    const priceTry = parsed.data.priceTry ?? plan.priceTry;
    const endsAtIso = new Date(now.getTime() + durationDays * 86_400_000).toISOString();

    const { data: license, error } = await admin
      .from('store_licenses')
      .upsert(
        {
          store_id: storeId,
          status: 'active',
          plan_name: plan.planName,
          price_try: priceTry,
          duration_days: durationDays,
          starts_at: nowIso,
          ends_at: endsAtIso,
          activated_by: auth.context.email,
          activated_at: nowIso,
        },
        { onConflict: 'store_id' },
      )
      .select('*')
      .single();

    if (error || !license) {
      return NextResponse.json(
        { error: 'Lisans aktifleştirilemedi.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ license });
  }

  const { data: existing } = await admin
    .from('store_licenses')
    .select('store_id')
    .eq('store_id', storeId)
    .maybeSingle();

  if (!existing) {
    const { data: inserted, error: insertError } = await admin
      .from('store_licenses')
      .insert({
        store_id: storeId,
        status: 'expired',
        plan_name: plan.planName,
        price_try: plan.priceTry,
        duration_days: plan.durationDays,
        ends_at: nowIso,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: 'Lisans durumu güncellenemedi.' },
        { status: 500 },
      );
    }
    return NextResponse.json({ license: inserted });
  }

  const { data: expiredLicense, error: expireError } = await admin
    .from('store_licenses')
    .update({
      status: 'expired',
      ends_at: nowIso,
    })
    .eq('store_id', storeId)
    .select('*')
    .single();

  if (expireError || !expiredLicense) {
    return NextResponse.json(
      { error: 'Lisans süresi sonlandırılamadı.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ license: expiredLicense });
}
