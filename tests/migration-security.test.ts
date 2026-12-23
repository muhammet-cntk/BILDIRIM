import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const migration0001Sql = readFileSync(
  path.join(process.cwd(), 'supabase/migrations/0001_initial_schema.sql'),
  'utf8',
);

const migrationSql = readFileSync(
  path.join(process.cwd(), 'supabase/migrations/0002_store_integrations_and_oauth.sql'),
  'utf8',
);

describe('0002_store_integrations_and_oauth.sql security invariants', () => {
  it('locks down store_integrations and oauth_states from anon and authenticated roles', () => {
    expect(migrationSql).toContain(
      'REVOKE ALL ON public.store_integrations FROM PUBLIC, anon, authenticated;',
    );
    expect(migrationSql).toContain(
      'REVOKE ALL ON public.oauth_states FROM PUBLIC, anon, authenticated;',
    );
  });

  it('exposes store_integrations_public view without encrypted token columns', () => {
    const viewMatch = migrationSql.match(
      /CREATE OR REPLACE VIEW public\.store_integrations_public AS([\s\S]*?);/,
    );
    expect(viewMatch).not.toBeNull();
    const viewBody = viewMatch?.[1] ?? '';

    expect(viewBody).not.toContain('access_token_encrypted');
    expect(viewBody).not.toContain('refresh_token_encrypted');
    expect(viewBody).not.toContain('token_key_version');
    expect(viewBody).toContain('s.owner_id = auth.uid()');
  });

  it('restricts SECURITY DEFINER RPCs to service_role with locked search_path', () => {
    expect(migrationSql).toContain('SET search_path = public, pg_temp');
    expect(migrationSql).toContain(
      'GRANT EXECUTE ON FUNCTION public.upsert_store_integration_tx',
    );
    expect(migrationSql).toContain(
      'GRANT EXECUTE ON FUNCTION public.disconnect_store_integration_tx',
    );
    expect(migrationSql).toContain(
      'GRANT EXECUTE ON FUNCTION public.consume_oauth_state_tx',
    );
  });

  it('pins search_path on set_updated_at and protects stores integration columns on INSERT and UPDATE from client roles', () => {
    expect(migration0001Sql).toContain('SET search_path = public, pg_temp');
    expect(migration0001Sql).toContain('protect_stores_integration_columns');
    expect(migration0001Sql).toContain("IF current_user IN ('anon', 'authenticated') THEN");
    expect(migration0001Sql).toContain('BEFORE INSERT OR UPDATE ON public.stores');
    expect(migration0001Sql).toContain("IF TG_OP = 'INSERT' THEN");
  });
});
