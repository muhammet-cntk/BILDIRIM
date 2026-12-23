import { z } from 'zod';
import { EVENT_TYPES } from '@/lib/types';

export const eventPayloadSchema = z.object({
  customerName: z.string().trim().max(80).optional(),
  city: z.string().trim().max(60).optional(),
  productTitle: z.string().trim().max(140).optional(),
  productUrl: z
    .string()
    .trim()
    .url('Geçerli bir ürün URL adresi girin.')
    .max(500)
    .optional()
    .or(z.literal('')),
  productImageUrl: z
    .string()
    .trim()
    .url('Geçerli bir görsel URL adresi girin.')
    .max(500)
    .optional()
    .or(z.literal('')),
  campaignTitle: z.string().trim().max(120).optional(),
  campaignSubtitle: z.string().trim().max(180).optional(),
  priceText: z.string().trim().max(40).optional(),
});

export const createEventSchema = z.object({
  event_type: z.enum(EVENT_TYPES),
  source: z.enum(['demo', 'manual']),
  occurred_at: z.string().datetime().optional(),
  payload: eventPayloadSchema,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
