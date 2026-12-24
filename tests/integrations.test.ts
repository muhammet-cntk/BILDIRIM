import { describe, expect, it } from 'vitest';
import { createDemoEventsForStore } from '@/lib/integrations/demo-adapter';
import { listIntegrationMetadata } from '@/lib/integrations/registry';

describe('integrations registry and demo adapter', () => {
  it('marks unconfigured external platforms as not configured', () => {
    const all = listIntegrationMetadata();
    const shopify = all.find((item) => item.provider === 'shopify');
    const ikas = all.find((item) => item.provider === 'ikas');
    const demo = all.find((item) => item.provider === 'demo');

    expect(shopify).toBeDefined();
    expect(shopify?.configured).toBe(false);
    expect(shopify?.requiredCredentials.length).toBeGreaterThan(0);

    expect(ikas?.configured).toBe(false);
    expect(ikas?.requiredCredentials).toEqual([
      'IKAS_CLIENT_ID',
      'IKAS_CLIENT_SECRET',
      'IKAS_REDIRECT_URI',
    ]);

    expect(demo?.configured).toBe(true);
  });

  it('tags generated demo events explicitly with source=demo', () => {
    const events = createDemoEventsForStore();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.source === 'demo')).toBe(true);
  });
});
