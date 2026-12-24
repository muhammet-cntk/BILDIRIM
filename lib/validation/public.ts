import { z } from 'zod';

export const uuidSchema = z.string().uuid('Geçersiz kimlik biçimi.');

export const recordImpressionSchema = z
  .object({
    eventId: z.string().uuid('Geçersiz olay kimliği.').optional(),
    productId: z.string().uuid('Geçersiz ürün kimliği.').optional(),
    sessionId: z
      .string()
      .trim()
      .min(8, 'Geçersiz oturum kimliği.')
      .max(128, 'Oturum kimliği çok uzun.'),
  })
  .refine((data) => Boolean(data.eventId || data.productId), {
    message: 'Olay veya ürün kimliği zorunludur.',
  });

export type RecordImpressionInput = z.infer<typeof recordImpressionSchema>;
