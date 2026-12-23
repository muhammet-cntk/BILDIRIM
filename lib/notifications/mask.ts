/**
 * Masks a customer's full name for storefront privacy (e.g. "Ayşe Kaya" -> "Ayşe K.").
 * Uses Turkish-aware uppercase for initials.
 */
export function maskCustomerName(rawName?: string | null): string {
  if (!rawName) {
    return 'Bir ziyaretçi';
  }

  const parts = rawName
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) {
    return 'Bir ziyaretçi';
  }

  if (parts.length === 1) {
    return parts[0];
  }

  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toLocaleUpperCase('tr-TR');

  return `${firstName} ${lastInitial}.`;
}
