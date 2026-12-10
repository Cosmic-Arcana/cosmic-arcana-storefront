import { RPC_CORRELATION_ID_METADATA_KEY } from "@cosmic-arcana/contracts";
import { resolveCorrelationId, runWithCorrelationId } from "@cosmic-arcana/sdk";

export const runWithRequestCorrelation = <T extends Response>(
  request: Request,
  callback: () => Promise<T>,
): Promise<T> => {
  const correlationId = resolveCorrelationId(request.headers.get(RPC_CORRELATION_ID_METADATA_KEY));

  return runWithCorrelationId(correlationId, async () => {
    const response = await callback();
    response.headers.set(RPC_CORRELATION_ID_METADATA_KEY, correlationId);
    return response;
  });
};

export const requestCorrelationHeaders = (request: Request): Record<string, string> => {
  const correlationId = request.headers.get(RPC_CORRELATION_ID_METADATA_KEY);
  return correlationId ? { [RPC_CORRELATION_ID_METADATA_KEY]: correlationId } : {};
};
