import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStoreOwnership } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';
import { uuidSchema } from '@/lib/validation/public';

interface RouteContext {
  params: Promise<{ storeId: string; productId: string }>;
}

const patchProductSchema = z.object({
  is_promoted: z.boolean(),
});

export async function PATCH(request: Request, context: RouteContext) {
  const { storeId, productId } = await context.params;
  if (!uuidSchema.safeParse(storeId).success || !uuidSchema.safeParse(productId).success) {
    return NextResponse.json({ error: 'Geçersiz kimlik biçimi.' }, { status: 400 });
  }

  const ownership = await requireStoreOwnership(storeId);
  if (!ownership.ok) return ownership.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = patchProductSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Geçersiz ürün güncelleme verisi.' },
      { status: 400 },
    );
  }

  const { data: product, error } = await ownership.context.supabase
    .from('store_products')
    .update({ is_promoted: parsed.data.is_promoted })
    .eq('id', productId)
    .eq('store_id', storeId)
    .select('*')
    .maybeSingle();

  if (error || !product) {
    return NextResponse.json(
      { error: 'Ürün durumu güncellenemedi.' },
      { status: error ? 500 : 404 },
    );
  }

  return NextResponse.json({ product });
}
