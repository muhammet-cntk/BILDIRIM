import { z } from 'zod';

export const uuidSchema = z.string().uuid('Geçersiz kimlik biçimi.');

export const recordImpressionSchema = z.object({
  eventId: z.string().uuid('Geçersiz olay kimliği.'),
  sessionId: z
    .string()
    .trim()
    .min(8, 'Geçersiz oturum kimliği.')
    .max(128, 'Oturum kimliği çok uzun.'),
});

export type RecordImpressionInput = z.infer<typeof recordImpressionSchema>;
