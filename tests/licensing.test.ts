import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getEffectiveLicenseStatus,
  getLicensePlanConfig,
  isAdminEmail,
  isStoreLicenseAllowsNotifications,
} from '@/lib/licensing/config';

const ORIGINAL_ENV = { ...process.env };

const mockGetAuthenticatedContext = vi.fn();

vi.mock('@/lib/auth', () => ({
  getAuthenticatedContext: () => mockGetAuthenticatedContext(),
}));

describe('Manual store licensing', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it('computes effective status and stops notifications when expired on live stores', () => {
    const now = new Date('2026-12-24T12:00:00Z');

    expect(
      getEffectiveLicenseStatus(
        { status: 'active', ends_at: '2026-12-20T00:00:00Z' },
        now,
      ),
    ).toBe('expired');

    expect(
      isStoreLicenseAllowsNotifications({
        license: { status: 'active', ends_at: '2026-12-20T00:00:00Z' },
        integrationStatus: 'connected',
        now,
      }),
    ).toBe(false);

    expect(
      isStoreLicenseAllowsNotifications({
        license: { status: 'expired', ends_at: '2026-12-20T00:00:00Z' },
        integrationStatus: 'demo',
        now,
      }),
    ).toBe(true);

    expect(
      isStoreLicenseAllowsNotifications({
        license: { status: 'active', ends_at: '2027-12-20T00:00:00Z' },
        integrationStatus: 'connected',
        now,
      }),
    ).toBe(true);
  });

  it('reads configurable price, duration, and admin emails from environment', () => {
    process.env.LICENSE_ANNUAL_PRICE_TRY = '6500';
    process.env.LICENSE_DEFAULT_DURATION_DAYS = '365';
    process.env.ADMIN_USER_EMAILS = 'admin@bildirim.app, owner@bildirim.app';

    const plan = getLicensePlanConfig();
    expect(plan.priceTry).toBe(6500);
    expect(plan.durationDays).toBe(365);
    expect(isAdminEmail('ADMIN@bildirim.app')).toBe(true);
    expect(isAdminEmail('user@example.com')).toBe(false);
  });

  it('rejects non-admin users on admin license PATCH endpoint with 403', async () => {
    process.env.ADMIN_USER_EMAILS = 'admin@bildirim.app';
    mockGetAuthenticatedContext.mockResolvedValue({
      ok: true,
      context: { userId: 'u1', email: 'merchant@example.com' },
    });

    const { PATCH } = await import('@/app/api/admin/licenses/[storeId]/route');
    const res = await PATCH(
      new Request('https://app.example.com/api/admin/licenses/550e8400-e29b-41d4-a716-446655440000', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'activate' }),
      }),
      { params: Promise.resolve({ storeId: '550e8400-e29b-41d4-a716-446655440000' }) },
    );

    expect(res.status).toBe(403);
  });
});
