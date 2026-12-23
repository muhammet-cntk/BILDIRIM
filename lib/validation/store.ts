import { z } from 'zod';
import { INTEGRATION_PROVIDERS, INTEGRATION_STATUSES } from '@/lib/types';

export function normalizeDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return new URL(trimmed).hostname;
    }
    return trimmed.replace(/\/+$/, '').split('/')[0] ?? trimmed;
  } catch {
    return trimmed;
  }
}

const domainSchema = z
  .string()
  .trim()
  .min(3, 'Alan adı en az 3 karakter olmalıdır.')
  .max(255, 'Alan adı en fazla 255 karakter olabilir.')
  .transform(normalizeDomain)
  .refine(
    (val) => /^[a-z0-9.-]+\.[a-z]{2,}$|^localhost(:\d+)?$/.test(val),
    'Geçerli bir alan adı girin (ör. magazam.com).',
  );

export const createStoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Mağaza adı en az 2 karakter olmalıdır.')
    .max(100, 'Mağaza adı en fazla 100 karakter olabilir.'),
  domain: domainSchema,
  timezone: z.string().trim().min(2).max(64).default('Europe/Istanbul'),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, 'Para birimi 3 harfli ISO kodu olmalıdır (ör. TRY, USD, EUR).')
    .default('TRY'),
  integration_provider: z.enum(INTEGRATION_PROVIDERS).default('none'),
  integration_status: z.enum(INTEGRATION_STATUSES).default('not_connected'),
});

export const updateStoreSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Mağaza adı en az 2 karakter olmalıdır.')
    .max(100, 'Mağaza adı en fazla 100 karakter olabilir.')
    .optional(),
  domain: domainSchema.optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .length(3, 'Para birimi 3 harfli ISO kodu olmalıdır.')
    .optional(),
  integration_provider: z.enum(INTEGRATION_PROVIDERS).optional(),
  integration_status: z.enum(INTEGRATION_STATUSES).optional(),
});

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
