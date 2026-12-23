import { describe, expect, it } from 'vitest';
import { createDemoEventsForStore } from '@/lib/integrations/demo-adapter';
import { listIntegrationMetadata } from '@/lib/integrations/registry';

describe('integrations registry and demo adapter', () => {
  it('marks unconfigured external platforms as not configured', () => {
    const all = listIntegrationMetadata();
    const shopify = all.find((item) => item.provider === 'shopify');
    const demo = all.find((item) => item.provider === 'demo');

    expect(shopify).toBeDefined();
    expect(shopify?.configured).toBe(false);
    expect(shopify?.requiredCredentials.length).toBeGreaterThan(0);

    expect(demo?.configured).toBe(true);
  });

  it('tags generated demo events explicitly with source=demo', () => {
    const events = createDemoEventsForStore();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.source === 'demo')).toBe(true);
  });
});
