-- Social Proof Sales Notifications - Initial Schema & RLS Policies

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Prevent direct client roles (anon/authenticated) from inserting invalid integration states or mutating integration columns
CREATE OR REPLACE FUNCTION public.protect_stores_integration_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.integration_provider NOT IN ('none', 'demo')
         OR (NEW.integration_provider = 'none' AND NEW.integration_status <> 'not_connected')
         OR (NEW.integration_provider = 'demo' AND NEW.integration_status <> 'demo') THEN
        RAISE EXCEPTION 'client roles can only insert stores with none/not_connected or demo integration state';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.integration_provider IS DISTINCT FROM OLD.integration_provider
         OR NEW.integration_status IS DISTINCT FROM OLD.integration_status THEN
        RAISE EXCEPTION 'integration_provider and integration_status cannot be modified directly by client roles';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 1. Stores
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  domain TEXT NOT NULL CHECK (char_length(trim(domain)) BETWEEN 3 AND 255),
  timezone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  currency TEXT NOT NULL DEFAULT 'TRY' CHECK (char_length(currency) = 3),
  integration_provider TEXT NOT NULL DEFAULT 'none'
    CHECK (integration_provider IN ('none', 'demo', 'shopify', 'woocommerce', 'ikas', 'custom')),
  integration_status TEXT NOT NULL DEFAULT 'not_connected'
    CHECK (integration_status IN ('connected', 'pending', 'error', 'demo', 'not_connected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stores_owner_id_idx ON public.stores (owner_id);

DROP TRIGGER IF EXISTS stores_set_updated_at ON public.stores;
CREATE TRIGGER stores_set_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS stores_protect_integration_columns ON public.stores;
CREATE TRIGGER stores_protect_integration_columns
  BEFORE INSERT OR UPDATE ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_stores_integration_columns();

-- 2. Store Events
CREATE TABLE IF NOT EXISTS public.store_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  provider_event_id TEXT,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('order_completed', 'product_added_to_cart', 'product_viewed', 'campaign')),
  source TEXT NOT NULL
    CHECK (source IN ('provider', 'demo', 'manual')),
  verified BOOLEAN NOT NULL DEFAULT false,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent duplicate ingestion for provider events that carry a provider_event_id
CREATE UNIQUE INDEX IF NOT EXISTS store_events_store_provider_event_uidx
  ON public.store_events (store_id, provider_event_id)
  WHERE provider_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS store_events_lookup_idx
  ON public.store_events (store_id, source, verified, occurred_at DESC);

-- 3. Notification Settings
CREATE TABLE IF NOT EXISTS public.notification_settings (
  store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT true,
  event_types TEXT[] NOT NULL DEFAULT ARRAY['order_completed', 'product_added_to_cart', 'product_viewed', 'campaign']::TEXT[]
    CHECK (
      event_types <@ ARRAY['order_completed', 'product_added_to_cart', 'product_viewed', 'campaign']::TEXT[]
    ),
  position TEXT NOT NULL DEFAULT 'bottom_left'
    CHECK (position IN ('bottom_left', 'bottom_right')),
  initial_delay_seconds INTEGER NOT NULL DEFAULT 4
    CHECK (initial_delay_seconds >= 0 AND initial_delay_seconds <= 120),
  interval_seconds INTEGER NOT NULL DEFAULT 12
    CHECK (interval_seconds >= 3 AND interval_seconds <= 300),
  max_per_session INTEGER NOT NULL DEFAULT 5
    CHECK (max_per_session >= 1 AND max_per_session <= 50),
  display_duration_seconds INTEGER NOT NULL DEFAULT 6
    CHECK (display_duration_seconds >= 2 AND display_duration_seconds <= 30),
  show_product_image BOOLEAN NOT NULL DEFAULT true,
  mask_customer_name BOOLEAN NOT NULL DEFAULT true,
  show_on_mobile BOOLEAN NOT NULL DEFAULT true,
  theme JSONB NOT NULL DEFAULT '{"backgroundColor":"#ffffff","textColor":"#0f172a","accentColor":"#0f766e","borderColor":"#e2e8f0","borderRadius":12}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS notification_settings_set_updated_at ON public.notification_settings;
CREATE TRIGGER notification_settings_set_updated_at
  BEFORE UPDATE ON public.notification_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Notification Impressions (privacy-safe: only hashed session ID, no raw IP or user-agent)
CREATE TABLE IF NOT EXISTS public.notification_impressions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.store_events(id) ON DELETE CASCADE,
  session_id_hash TEXT NOT NULL CHECK (char_length(session_id_hash) BETWEEN 16 AND 128),
  shown_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notification_impressions_store_shown_idx
  ON public.notification_impressions (store_id, shown_at DESC);

CREATE INDEX IF NOT EXISTS notification_impressions_session_idx
  ON public.notification_impressions (store_id, session_id_hash);

-- Enable Row Level Security
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_impressions ENABLE ROW LEVEL SECURITY;

-- RLS Policies: stores
CREATE POLICY stores_owner_select ON public.stores
  FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY stores_owner_insert ON public.stores
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY stores_owner_update ON public.stores
  FOR UPDATE USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE POLICY stores_owner_delete ON public.stores
  FOR DELETE USING (auth.uid() = owner_id);

-- RLS Policies: store_events
CREATE POLICY store_events_owner_select ON public.store_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_events.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_events_owner_insert ON public.store_events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_events.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_events_owner_update ON public.store_events
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_events.store_id AND s.owner_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_events.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_events_owner_delete ON public.store_events
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_events.store_id AND s.owner_id = auth.uid()
    )
  );

-- RLS Policies: notification_settings
CREATE POLICY notification_settings_owner_select ON public.notification_settings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_settings.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY notification_settings_owner_insert ON public.notification_settings
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_settings.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY notification_settings_owner_update ON public.notification_settings
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_settings.store_id AND s.owner_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_settings.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY notification_settings_owner_delete ON public.notification_settings
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_settings.store_id AND s.owner_id = auth.uid()
    )
  );

-- RLS Policies: notification_impressions (read-only for store owner; writes happen via validated server API)
CREATE POLICY notification_impressions_owner_select ON public.notification_impressions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = notification_impressions.store_id AND s.owner_id = auth.uid()
    )
  );
