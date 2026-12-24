import { createHmac, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { maskCustomerName } from '@/lib/notifications/mask';
import { StoreEventPayload } from '@/lib/types';

export const ikasWebhookEnvelopeSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  scope: z.string().min(1),
  merchantId: z.string().min(1),
  data: z.string().min(1),
  signature: z.string().min(1),
  authorizedAppId: z.string().min(1),
});

export type IkasWebhookEnvelope = z.infer<typeof ikasWebhookEnvelopeSchema>;

const ikasAddressSchema = z
  .object({
    city: z
      .object({
        name: z.string().trim().min(1).max(60).nullable().optional(),
      })
      .nullable()
      .optional(),
  })
  .nullable()
  .optional();

export const ikasOrderDataSchema = z.object({
  id: z.string().min(1).optional(),
  orderedAt: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
  totalFinalPrice: z.number().finite().nonnegative().nullable().optional(),
  currencySymbol: z.string().trim().max(10).nullable().optional(),
  customer: z
    .object({
      firstName: z.string().trim().max(60).nullable().optional(),
      lastName: z.string().trim().max(60).nullable().optional(),
      fullName: z.string().trim().max(100).nullable().optional(),
    })
    .nullable()
    .optional(),
  shippingAddress: ikasAddressSchema,
  billingAddress: ikasAddressSchema,
  orderLineItems: z
    .array(
      z.object({
        variant: z
          .object({
            name: z.string().trim().max(140).nullable().optional(),
          })
          .nullable()
          .optional(),
      }),
    )
    .optional(),
});

export type IkasOrderData = z.infer<typeof ikasOrderDataSchema>;

export const ikasAppDeletedDataSchema = z.object({
  deletedAt: z.string().optional(),
});

/**
 * Verifies ikas webhook HMAC-SHA256 signature over the raw `data` string
 * using constant-time comparison (`crypto.timingSafeEqual`).
 */
export function verifyIkasWebhookSignature(
  rawDataString: string,
  receivedSignature: string,
  clientSecret: string,
): boolean {
  if (!clientSecret || !receivedSignature || !/^[0-9a-fA-F]{64}$/.test(receivedSignature)) {
    return false;
  }

  const expectedDigest = createHmac('sha256', clientSecret)
    .update(rawDataString, 'utf8')
    .digest();
  const receivedDigest = Buffer.from(receivedSignature, 'hex');

  if (expectedDigest.length !== receivedDigest.length) {
    return false;
  }

  return timingSafeEqual(expectedDigest, receivedDigest);
}

/**
 * Extracts only minimal, privacy-safe fields for social proof notifications.
 * Customer name is masked immediately; no email, phone, or street address is retained.
 */
export function extractSafeOrderPayload(order: IkasOrderData): StoreEventPayload {
  const fullName =
    order.customer?.fullName?.trim() ||
    [order.customer?.firstName, order.customer?.lastName]
      .filter((part): part is string => Boolean(part && part.trim()))
      .join(' ');

  const maskedCustomerName = maskCustomerName(fullName || null);

  const city =
    order.shippingAddress?.city?.name?.trim() ||
    order.billingAddress?.city?.name?.trim() ||
    undefined;

  const productTitle = order.orderLineItems?.[0]?.variant?.name?.trim() || undefined;

  const priceText =
    typeof order.totalFinalPrice === 'number' && order.currencySymbol
      ? `${order.totalFinalPrice} ${order.currencySymbol}`
      : undefined;

  return {
    customerName: maskedCustomerName,
    ...(city ? { city } : {}),
    ...(productTitle ? { productTitle } : {}),
    ...(priceText ? { priceText } : {}),
  };
}

export function getIkasWebhookSecret(): string | null {
  const secret = process.env.IKAS_CLIENT_SECRET?.trim();
  if (!secret || secret.includes('your-')) {
    return null;
  }
  return secret;
}
