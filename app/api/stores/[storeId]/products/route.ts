import { NextResponse } from 'next/server';
import { requireStoreOwnership } from '@/lib/auth';
import { uuidSchema } from '@/lib/validation/public';
import { StoreProduct } from '@/lib/types';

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

  const { data, error } = await ownership.context.supabase
    .from('store_products')
    .select('*')
    .eq('store_id', storeId)
    .order('synced_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: 'Ürün havuzu yüklenemedi.' },
      { status: 500 },
    );
  }

  const products = (data as StoreProduct[] | null) ?? [];
  const lastSyncedAt = products[0]?.synced_at ?? null;

  return NextResponse.json({ products, lastSyncedAt });
}
