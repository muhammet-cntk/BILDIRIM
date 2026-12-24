-- Smart Product Promotions, Notification Modes, and Product Catalog Cache

-- 1. Extend notification_settings with notification_mode and promotion_template
ALTER TABLE public.notification_settings
  ADD COLUMN IF NOT EXISTS notification_mode TEXT NOT NULL DEFAULT 'orders_only'
    CHECK (notification_mode IN ('orders_only', 'smart_promotions', 'hybrid')),
  ADD COLUMN IF NOT EXISTS promotion_template TEXT NOT NULL DEFAULT 'Öne çıkan ürün: {productName}'
    CHECK (char_length(trim(promotion_template)) BETWEEN 3 AND 160);

-- 2. Synced product catalog pool (cached server-side; storefront widget never calls ikas API)
CREATE TABLE IF NOT EXISTS public.store_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  external_product_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 255),
  category TEXT,
  image_url TEXT,
  product_url TEXT,
  is_promoted BOOLEAN NOT NULL DEFAULT true,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT store_products_store_external_uniq UNIQUE (store_id, external_product_id)
);

CREATE INDEX IF NOT EXISTS store_products_store_promoted_idx
  ON public.store_products (store_id, is_promoted, synced_at DESC);

DROP TRIGGER IF EXISTS store_products_set_updated_at ON public.store_products;
CREATE TRIGGER store_products_set_updated_at
  BEFORE UPDATE ON public.store_products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.store_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY store_products_owner_select ON public.store_products
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_products.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_products_owner_insert ON public.store_products
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_products.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_products_owner_update ON public.store_products
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_products.store_id AND s.owner_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_products.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_products_owner_delete ON public.store_products
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_products.store_id AND s.owner_id = auth.uid()
    )
  );

-- 3. Allow notification_impressions to track either a store_event or a promoted store_product
ALTER TABLE public.notification_impressions
  ALTER COLUMN event_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.store_products(id) ON DELETE CASCADE;

ALTER TABLE public.notification_impressions
  DROP CONSTRAINT IF EXISTS notification_impressions_target_check;

ALTER TABLE public.notification_impressions
  ADD CONSTRAINT notification_impressions_target_check
  CHECK (event_id IS NOT NULL OR product_id IS NOT NULL);
