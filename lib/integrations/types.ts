import { EventSource, EventType, IntegrationProvider, StoreEventPayload } from '@/lib/types';

export interface NormalizedExternalEvent {
  providerEventId: string | null;
  eventType: EventType;
  source: EventSource;
  verified: boolean;
  occurredAt: string;
  payload: StoreEventPayload;
}

export interface IntegrationMetadata {
  provider: IntegrationProvider;
  displayName: string;
  configured: boolean;
  summaryTr: string;
  requiredCredentials: string[];
  webhookSignatureHeader: string | null;
  documentationNoteTr: string;
}

export interface StoreIntegrationAdapter {
  readonly metadata: IntegrationMetadata;
  verifyWebhookSignature(rawBody: string, headers: Headers, secret: string): Promise<boolean>;
  parseWebhookEvent(rawBody: string): Promise<NormalizedExternalEvent | null>;
}
