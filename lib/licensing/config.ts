import { IntegrationStatus, LicenseStatus, StoreLicense } from '@/lib/types';

export interface LicensePlanConfig {
  planName: string;
  priceTry: number;
  durationDays: number;
}

export function getLicensePlanConfig(): LicensePlanConfig {
  const rawPrice = Number.parseInt(process.env.LICENSE_ANNUAL_PRICE_TRY ?? '', 10);
  const rawDays = Number.parseInt(process.env.LICENSE_DEFAULT_DURATION_DAYS ?? '', 10);

  return {
    planName: process.env.LICENSE_PLAN_NAME?.trim() || 'Yıllık Standart Lisans',
    priceTry: Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 4900,
    durationDays:
      Number.isFinite(rawDays) && rawDays >= 30 && rawDays <= 1095 ? rawDays : 365,
  };
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_USER_EMAILS?.trim();
  if (!raw) return false;

  const allowed = raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);

  return allowed.includes(email.trim().toLowerCase());
}

export function getEffectiveLicenseStatus(
  license: Pick<StoreLicense, 'status' | 'ends_at'> | null | undefined,
  now = new Date(),
): LicenseStatus {
  if (!license) return 'pending';
  if (license.status === 'expired') return 'expired';
  if (license.status === 'active') {
    if (license.ends_at && new Date(license.ends_at).getTime() <= now.getTime()) {
      return 'expired';
    }
    return 'active';
  }
  return 'pending';
}

export function isStoreLicenseAllowsNotifications(params: {
  license: Pick<StoreLicense, 'status' | 'ends_at'> | null | undefined;
  integrationStatus: IntegrationStatus;
  now?: Date;
}): boolean {
  // Demo mode always remains testable before purchasing a license.
  if (params.integrationStatus === 'demo') {
    return true;
  }

  // If no license row exists yet (e.g. before migration is applied), keep existing stores compatible.
  if (!params.license) {
    return true;
  }

  return getEffectiveLicenseStatus(params.license, params.now) === 'active';
}

export const LICENSE_STATUS_BADGES: Record<
  LicenseStatus,
  { label: string; className: string }
> = {
  pending: { label: 'Bekliyor', className: 'bg-amber-50 text-amber-800' },
  active: { label: 'Aktif', className: 'bg-emerald-50 text-emerald-800' },
  expired: { label: 'Süresi Doldu', className: 'bg-red-50 text-red-800' },
};
