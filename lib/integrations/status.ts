import { IntegrationProvider, IntegrationStatus } from '@/lib/types';
import { getIntegrationMetadata } from '@/lib/integrations/registry';

export const INTEGRATION_STATUS_BADGES: Record<
  IntegrationStatus,
  { label: string; className: string }
> = {
  connected: { label: 'Bağlı', className: 'bg-emerald-100 text-emerald-900' },
  pending: { label: 'Bağlantı Bekliyor', className: 'bg-blue-100 text-blue-900' },
  error: { label: 'Hata', className: 'bg-red-100 text-red-900' },
  demo: { label: 'Demo Modu', className: 'bg-amber-100 text-amber-900' },
  not_connected: { label: 'Bağlı Değil', className: 'bg-slate-200 text-slate-800' },
};

export interface ResolveIntegrationStateInput {
  currentProvider: IntegrationProvider;
  currentStatus: IntegrationStatus;
  requestedProvider?: IntegrationProvider;
  requestedStatus?: IntegrationStatus;
}

/**
 * Recomputes integration_status on the server whenever provider or status changes.
 * Clients can never mark an unconfigured integration as connected, nor spoof 'connected'.
 */
export function resolveIntegrationPatchState({
  currentProvider,
  currentStatus,
  requestedProvider,
  requestedStatus,
}: ResolveIntegrationStateInput): {
  integration_provider: IntegrationProvider;
  integration_status: IntegrationStatus;
} {
  const targetProvider = requestedProvider ?? currentProvider;
  const providerMeta = getIntegrationMetadata(targetProvider);

  if (targetProvider === 'demo') {
    return {
      integration_provider: 'demo',
      integration_status: 'demo',
    };
  }

  if (targetProvider === 'none') {
    return {
      integration_provider: 'none',
      integration_status: 'not_connected',
    };
  }

  if (!providerMeta.configured) {
    return {
      integration_provider: targetProvider,
      integration_status: 'not_connected',
    };
  }

  // Configured external providers cannot be marked 'connected' by a client PATCH request;
  // only server-side OAuth/token verification can establish 'connected'.
  const providerChanged =
    requestedProvider !== undefined && requestedProvider !== currentProvider;
  const candidateStatus = providerChanged
    ? (requestedStatus ?? 'not_connected')
    : (requestedStatus ?? currentStatus);

  if (candidateStatus === 'connected' && (providerChanged || requestedStatus === 'connected')) {
    return {
      integration_provider: targetProvider,
      integration_status: currentStatus === 'connected' && !providerChanged ? 'connected' : 'not_connected',
    };
  }

  if (candidateStatus === 'demo') {
    return {
      integration_provider: targetProvider,
      integration_status: 'not_connected',
    };
  }

  return {
    integration_provider: targetProvider,
    integration_status: candidateStatus,
  };
}
