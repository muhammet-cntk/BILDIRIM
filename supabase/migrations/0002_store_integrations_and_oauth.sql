-- Stage 1 (Hardened): Encrypted store integrations, safe public view, single-use OAuth states, and atomic transaction RPCs

-- 1. Store Integrations (server-only table for encrypted tokens + provider metadata)
CREATE TABLE IF NOT EXISTS public.store_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  provider TEXT NOT NULL
    CHECK (provider IN ('ikas', 'shopify', 'woocommerce', 'custom')),
  external_merchant_id TEXT,
  external_store_name TEXT,
  authorized_app_id TEXT,
  scopes TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  status TEXT NOT NULL DEFAULT 'not_connected'
    CHECK (status IN ('connected', 'pending', 'error', 'not_connected', 'disconnected')),
  token_type TEXT,
  access_token_encrypted TEXT,
  refresh_token_encrypted TEXT,
  token_expires_at TIMESTAMPTZ,
  token_key_version INTEGER,
  last_verified_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT store_integrations_store_provider_uniq UNIQUE (store_id, provider)
);

-- Unambiguous lookup by external merchant ID (e.g., ikas merchantId on webhooks)
CREATE UNIQUE INDEX IF NOT EXISTS store_integrations_provider_merchant_uidx
  ON public.store_integrations (provider, external_merchant_id)
  WHERE external_merchant_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS store_integrations_store_id_idx
  ON public.store_integrations (store_id);

DROP TRIGGER IF EXISTS store_integrations_set_updated_at ON public.store_integrations;
CREATE TRIGGER store_integrations_set_updated_at
  BEFORE UPDATE ON public.store_integrations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.store_integrations ENABLE ROW LEVEL SECURITY;

-- Table-level privilege lockdown: anon/authenticated cannot read or mutate store_integrations directly
REVOKE ALL ON public.store_integrations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.store_integrations TO service_role;

-- Safe metadata view excluding all encrypted token columns and internal key versions
CREATE OR REPLACE VIEW public.store_integrations_public AS
SELECT
  si.id,
  si.store_id,
  si.provider,
  si.external_merchant_id,
  si.external_store_name,
  si.scopes,
  si.status,
  si.token_expires_at,
  si.last_verified_at,
  si.last_error,
  si.updated_at
FROM public.store_integrations si
WHERE EXISTS (
  SELECT 1 FROM public.stores s
  WHERE s.id = si.store_id AND s.owner_id = auth.uid()
);

REVOKE ALL ON public.store_integrations_public FROM PUBLIC, anon;
GRANT SELECT ON public.store_integrations_public TO authenticated, service_role;

-- 2. OAuth States (strictly server-only, short TTL, single-use, hashed state)
CREATE TABLE IF NOT EXISTS public.oauth_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state_hash TEXT NOT NULL UNIQUE CHECK (char_length(state_hash) = 64),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL
    CHECK (provider IN ('ikas', 'shopify', 'woocommerce', 'custom')),
  store_domain_hint TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS oauth_states_expires_at_idx
  ON public.oauth_states (expires_at);

CREATE INDEX IF NOT EXISTS oauth_states_store_user_idx
  ON public.oauth_states (store_id, user_id);

ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.oauth_states FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.oauth_states TO service_role;

-- 3. Atomic PostgreSQL Transaction RPCs (service_role only)
CREATE OR REPLACE FUNCTION public.upsert_store_integration_tx(
  p_store_id UUID,
  p_provider TEXT,
  p_external_merchant_id TEXT,
  p_external_store_name TEXT,
  p_authorized_app_id TEXT,
  p_scopes TEXT[],
  p_status TEXT,
  p_token_type TEXT,
  p_access_token_encrypted TEXT,
  p_refresh_token_encrypted TEXT,
  p_token_expires_at TIMESTAMPTZ,
  p_token_key_version INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_integration_id UUID;
BEGIN
  IF p_store_id IS NULL THEN
    RAISE EXCEPTION 'store_id cannot be null';
  END IF;

  IF p_provider NOT IN ('ikas', 'shopify', 'woocommerce', 'custom') THEN
    RAISE EXCEPTION 'unsupported integration provider: %', p_provider;
  END IF;

  IF p_status NOT IN ('connected', 'pending', 'error', 'not_connected', 'disconnected') THEN
    RAISE EXCEPTION 'invalid integration status: %', p_status;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stores WHERE id = p_store_id) THEN
    RAISE EXCEPTION 'store not found: %', p_store_id;
  END IF;

  IF p_status = 'connected' AND (p_access_token_encrypted IS NULL OR char_length(p_access_token_encrypted) = 0) THEN
    RAISE EXCEPTION 'connected status requires encrypted access token';
  END IF;

  INSERT INTO public.store_integrations (
    store_id,
    provider,
    external_merchant_id,
    external_store_name,
    authorized_app_id,
    scopes,
    status,
    token_type,
    access_token_encrypted,
    refresh_token_encrypted,
    token_expires_at,
    token_key_version,
    last_verified_at,
    last_error
  )
  VALUES (
    p_store_id,
    p_provider,
    p_external_merchant_id,
    p_external_store_name,
    p_authorized_app_id,
    COALESCE(p_scopes, '{}'::TEXT[]),
    p_status,
    p_token_type,
    p_access_token_encrypted,
    p_refresh_token_encrypted,
    p_token_expires_at,
    p_token_key_version,
    CASE WHEN p_status = 'connected' THEN now() ELSE NULL END,
    NULL
  )
  ON CONFLICT (store_id, provider)
  DO UPDATE SET
    external_merchant_id = EXCLUDED.external_merchant_id,
    external_store_name = EXCLUDED.external_store_name,
    authorized_app_id = EXCLUDED.authorized_app_id,
    scopes = EXCLUDED.scopes,
    status = EXCLUDED.status,
    token_type = EXCLUDED.token_type,
    access_token_encrypted = EXCLUDED.access_token_encrypted,
    refresh_token_encrypted = EXCLUDED.refresh_token_encrypted,
    token_expires_at = EXCLUDED.token_expires_at,
    token_key_version = EXCLUDED.token_key_version,
    last_verified_at = EXCLUDED.last_verified_at,
    last_error = NULL
  RETURNING id INTO v_integration_id;

  UPDATE public.stores
  SET
    integration_provider = p_provider,
    integration_status = CASE
      WHEN p_status = 'connected' THEN 'connected'
      WHEN p_status = 'pending' THEN 'pending'
      WHEN p_status = 'error' THEN 'error'
      ELSE 'not_connected'
    END
  WHERE id = p_store_id;

  RETURN v_integration_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.disconnect_store_integration_tx(
  p_store_id UUID,
  p_provider TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_store_id IS NULL THEN
    RAISE EXCEPTION 'store_id cannot be null';
  END IF;

  IF p_provider NOT IN ('ikas', 'shopify', 'woocommerce', 'custom') THEN
    RAISE EXCEPTION 'unsupported integration provider: %', p_provider;
  END IF;

  UPDATE public.store_integrations
  SET
    status = 'disconnected',
    access_token_encrypted = NULL,
    refresh_token_encrypted = NULL,
    token_expires_at = NULL,
    token_key_version = NULL
  WHERE store_id = p_store_id AND provider = p_provider;

  UPDATE public.stores
  SET integration_status = 'not_connected'
  WHERE id = p_store_id AND integration_provider = p_provider;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_oauth_state_tx(
  p_state_hash TEXT
)
RETURNS TABLE (
  id UUID,
  store_id UUID,
  user_id UUID,
  provider TEXT,
  store_domain_hint TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_state_hash IS NULL OR char_length(p_state_hash) <> 64 THEN
    RAISE EXCEPTION 'invalid state_hash';
  END IF;

  RETURN QUERY
  UPDATE public.oauth_states
  SET consumed_at = now()
  WHERE state_hash = p_state_hash
    AND consumed_at IS NULL
    AND expires_at > now()
  RETURNING
    oauth_states.id,
    oauth_states.store_id,
    oauth_states.user_id,
    oauth_states.provider,
    oauth_states.store_domain_hint;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_store_integration_tx(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, INTEGER
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_store_integration_tx(
  UUID, TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, INTEGER
) TO service_role;

REVOKE ALL ON FUNCTION public.disconnect_store_integration_tx(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.disconnect_store_integration_tx(UUID, TEXT)
  TO service_role;

REVOKE ALL ON FUNCTION public.consume_oauth_state_tx(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_oauth_state_tx(TEXT)
  TO service_role;
