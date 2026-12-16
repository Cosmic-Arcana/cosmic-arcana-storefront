import { ClientProxyFactory, Transport } from "@nestjs/microservices";
import {
  authenticatedRpcEnvelope,
  attachCorrelationMetadata,
  getCorrelationId,
  RpcCallError,
  runWithCorrelationId,
  toRpcCallError,
} from "@cosmic-arcana/sdk";
import {
  TAROT_MESSAGE_PATTERNS,
  type CreateTarotReadingRequestV1,
  type GetTarotReadingRequestV1,
  type SpreadDetailsV1,
} from "@cosmic-arcana/contracts";
import { catchError, firstValueFrom, throwError, timeout } from "rxjs";
import { randomUUID } from "node:crypto";
import type { RpcError } from "@cosmic-arcana/contracts";

const CREATE_TIMEOUT_MS = Number(process.env.TAROT_CREATE_TIMEOUT_MS ?? 75_000);
const READ_TIMEOUT_MS = Number(process.env.TAROT_READ_TIMEOUT_MS ?? 10_000);
const MAX_CONNECT_ATTEMPTS = 3;

export class TarotRpcError extends Error {
  constructor(
    readonly rpcError: RpcError,
    readonly status = 502,
  ) {
    super(rpcError.message);
    this.name = "TarotRpcError";
  }
}

export const tarotRpcConfigured = (): boolean =>
  Boolean(process.env.TAROT_RPC_HOST && process.env.TAROT_RPC_PORT);

export const createSpread = (question: string, accessToken: string): Promise<SpreadDetailsV1> => {
  const trimmed = question.trim();
  if (!trimmed) throw new Error("question is empty");
  const request: CreateTarotReadingRequestV1 = { question: trimmed };
  return sendTarotRequest(
    TAROT_MESSAGE_PATTERNS.createReading,
    request,
    accessToken,
    CREATE_TIMEOUT_MS,
  );
};

export const getSpread = (readingId: string, accessToken: string): Promise<SpreadDetailsV1> => {
  const request: GetTarotReadingRequestV1 = { readingId };
  return sendTarotRequest(
    TAROT_MESSAGE_PATTERNS.getReading,
    request,
    accessToken,
    READ_TIMEOUT_MS,
    true,
  );
};

const sendTarotRequest = async <T>(
  pattern: string,
  request: unknown,
  accessToken: string,
  timeoutMs: number,
  retrySafeResponse = false,
): Promise<T> => {
  if (!tarotRpcConfigured()) throw new Error("Tarot RPC is not configured");

  const correlationId = getCorrelationId() ?? randomUUID();
  return runWithCorrelationId(correlationId, async () => {
    for (let attempt = 0; attempt < MAX_CONNECT_ATTEMPTS; attempt += 1) {
      const client = ClientProxyFactory.create({
        transport: Transport.TCP,
        options: {
          host: process.env.TAROT_RPC_HOST,
          port: Number(process.env.TAROT_RPC_PORT),
        },
      });
      attachCorrelationMetadata(client);
      try {
        return await firstValueFrom(
          client.send<T>(pattern, authenticatedRpcEnvelope(request, accessToken)).pipe(
            timeout(timeoutMs),
            catchError((error: unknown) => throwError(() => toRpcCallError(error, correlationId))),
          ),
        );
      } catch (error) {
        const rpcError =
          error instanceof RpcCallError
            ? error.rpcError
            : toRpcCallError(error, correlationId).rpcError;
        if (rpcError.code === "reading_not_found") {
          throw new TarotRpcError(rpcError, 404);
        }
        if (rpcError.code === "reading_generation_unavailable") {
          throw new TarotRpcError(rpcError, 503);
        }
        const retryable =
          isPreDispatchConnectionFailure(error) || (retrySafeResponse && rpcError.retryable);
        if (attempt + 1 >= MAX_CONNECT_ATTEMPTS || !retryable) {
          const status =
            rpcError.code === "unauthorized"
              ? 401
              : rpcError.code === "forbidden"
                ? 403
                : rpcError.retryable
                  ? 503
                  : 502;
          throw new TarotRpcError(rpcError, status);
        }
      } finally {
        await client.close();
      }
      await delay(100 * 2 ** attempt);
    }
    throw new TarotRpcError(
      toRpcCallError(new Error("Tarot service is unavailable"), correlationId).rpcError,
      503,
    );
  });
};

const isPreDispatchConnectionFailure = (error: unknown): boolean => {
  if (error instanceof RpcCallError) error = error.originalError;
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; message?: unknown };
  const retryableCodes = ["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "ENOTFOUND"];
  const message = typeof record.message === "string" ? record.message : "";
  return (
    retryableCodes.includes(String(record.code)) ||
    retryableCodes.some((code) => message.includes(code))
  );
};

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
