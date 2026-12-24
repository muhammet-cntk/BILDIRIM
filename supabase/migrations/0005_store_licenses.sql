-- Manual Annual Store Licensing (no automatic payment gateway in v1)

CREATE TABLE IF NOT EXISTS public.store_licenses (
  store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'expired')),
  plan_name TEXT NOT NULL DEFAULT 'Yıllık Standart Lisans',
  price_try INTEGER NOT NULL DEFAULT 4900 CHECK (price_try > 0),
  duration_days INTEGER NOT NULL DEFAULT 365 CHECK (duration_days BETWEEN 30 AND 1095),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  payment_request_note TEXT,
  payment_requested_at TIMESTAMPTZ,
  activated_by TEXT,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS store_licenses_status_ends_idx
  ON public.store_licenses (status, ends_at);

DROP TRIGGER IF EXISTS store_licenses_set_updated_at ON public.store_licenses;
CREATE TRIGGER store_licenses_set_updated_at
  BEFORE UPDATE ON public.store_licenses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent client roles (anon/authenticated) from self-activating or altering price/dates
CREATE OR REPLACE FUNCTION public.protect_store_licenses_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'pending' OR NEW.starts_at IS NOT NULL OR NEW.ends_at IS NOT NULL OR NEW.activated_at IS NOT NULL THEN
        RAISE EXCEPTION 'client roles can only create pending license requests';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.status IS DISTINCT FROM OLD.status
         OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
         OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
         OR NEW.price_try IS DISTINCT FROM OLD.price_try
         OR NEW.duration_days IS DISTINCT FROM OLD.duration_days
         OR NEW.activated_by IS DISTINCT FROM OLD.activated_by
         OR NEW.activated_at IS DISTINCT FROM OLD.activated_at THEN
        RAISE EXCEPTION 'license activation and terms can only be modified by server admin';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS store_licenses_protect_columns ON public.store_licenses;
CREATE TRIGGER store_licenses_protect_columns
  BEFORE INSERT OR UPDATE ON public.store_licenses
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_store_licenses_columns();

ALTER TABLE public.store_licenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY store_licenses_owner_select ON public.store_licenses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_licenses.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_licenses_owner_insert ON public.store_licenses
  FOR INSERT WITH CHECK (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_licenses.store_id AND s.owner_id = auth.uid()
    )
  );

CREATE POLICY store_licenses_owner_update ON public.store_licenses
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_licenses.store_id AND s.owner_id = auth.uid()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.stores s
      WHERE s.id = store_licenses.store_id AND s.owner_id = auth.uid()
    )
  );
