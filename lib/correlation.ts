import { RPC_CORRELATION_ID_METADATA_KEY } from "@cosmic-arcana/contracts";
import { getCorrelationId, resolveCorrelationId, runWithCorrelationId } from "@cosmic-arcana/sdk";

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

/** The id of the request being served: from the async context, else from the request header the proxy set. */
export const currentCorrelationId = async (): Promise<string> => {
  const stored = getCorrelationId();
  if (stored) return stored;
  try {
    const { headers } = await import("next/headers");
    return resolveCorrelationId((await headers()).get(RPC_CORRELATION_ID_METADATA_KEY));
  } catch {
    return resolveCorrelationId(undefined);
  }
};

export const requestCorrelationHeaders = (request: Request): Record<string, string> => {
  const correlationId = request.headers.get(RPC_CORRELATION_ID_METADATA_KEY);
  return correlationId ? { [RPC_CORRELATION_ID_METADATA_KEY]: correlationId } : {};
};
