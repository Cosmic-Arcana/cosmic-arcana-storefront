import type { SpreadHistoryItemV1, SpreadHistoryPageV1 } from "@cosmic-arcana/sdk";

export const historyBaseUrl = (): string => (process.env.HISTORY_BASE_URL ?? "").replace(/\/$/, "");

export const parseHistoryPage = (body: unknown): SpreadHistoryPageV1 => {
  if (!body || typeof body !== "object") {
    throw new Error("history page is not an object");
  }
  const record = body as Record<string, unknown>;
  if (!Array.isArray(record.items)) {
    throw new Error("history items missing");
  }
  const items = record.items.map((item) => {
    if (!item || typeof item !== "object") {
      throw new Error("history item invalid");
    }
    const row = item as Record<string, unknown>;
    if (typeof row.spreadId !== "string" || typeof row.prediction !== "string") {
      throw new Error("history item fields missing");
    }
    return {
      spreadId: row.spreadId,
      question: typeof row.question === "string" ? row.question : "",
      cards: Array.isArray(row.cards) ? (row.cards as SpreadHistoryItemV1["cards"]) : [],
      prediction: row.prediction,
      createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
    };
  });
  return {
    items,
    nextCursor: typeof record.nextCursor === "string" ? record.nextCursor : null,
  };
};

export type ReadingsView =
  | { kind: "empty" }
  | { kind: "list"; items: SpreadHistoryItemV1[] }
  | { kind: "error"; message: string };

export const readingsView = (
  page: SpreadHistoryPageV1 | null,
  error: string | null,
): ReadingsView => {
  if (error) {
    return { kind: "error", message: error };
  }
  if (!page || page.items.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "list", items: page.items };
};

export const fetchHistoryPage = async (accessToken: string): Promise<SpreadHistoryPageV1> => {
  const base = historyBaseUrl();
  if (!base) {
    throw new Error("HISTORY_BASE_URL is not set");
  }
  const { currentCorrelationId } = await import("./correlation.ts");
  const response = await fetch(`${base}/spread-history`, {
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
      "x-correlation-id": await currentCorrelationId(),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(Number(process.env.HISTORY_TIMEOUT_MS ?? 5_000)),
  });
  if (!response.ok) {
    throw new Error(`history ${response.status}`);
  }
  return parseHistoryPage(await response.json());
};

export const itemBySpreadId = (
  page: SpreadHistoryPageV1,
  spreadId: string,
): SpreadHistoryItemV1 | null => page.items.find((item) => item.spreadId === spreadId) ?? null;

export type ReadingDetailView =
  | { kind: "signed-out" }
  | { kind: "unconfigured" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; item: SpreadHistoryItemV1 };

/**
 * Decides what a reading page shows before any JSX exists, so the page never builds elements
 * inside a try/catch — React cannot catch render errors that way.
 */
export const resolveReadingDetail = async ({
  userId,
  accessToken,
  spreadId,
  configured,
  loadPage,
}: {
  userId: string | null;
  accessToken: string | null;
  spreadId: string;
  configured: boolean;
  loadPage: (accessToken: string) => Promise<SpreadHistoryPageV1>;
}): Promise<ReadingDetailView> => {
  if (!userId || !accessToken) {
    return { kind: "signed-out" };
  }
  if (!configured) {
    return { kind: "unconfigured" };
  }
  try {
    const page = await loadPage(accessToken);
    const item = itemBySpreadId(page, spreadId);
    return item ? { kind: "ready", item } : { kind: "missing" };
  } catch (cause) {
    return { kind: "error", message: cause instanceof Error ? cause.message : "history failed" };
  }
};

const SPREAD_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The id travels into an upstream url path, so it is checked before it is ever interpolated. */
export const isSpreadId = (value: string): boolean => SPREAD_ID.test(value);

export type DeleteOutcome = {
  status: number;
  body: { deleted: true } | { error: string };
};

export const deleteOutcome = (upstreamStatus: number): DeleteOutcome => {
  if (upstreamStatus === 404) {
    return { status: 404, body: { error: "not found" } };
  }
  if (upstreamStatus >= 200 && upstreamStatus < 300) {
    return { status: 200, body: { deleted: true } };
  }
  return { status: 502, body: { error: `history ${upstreamStatus}` } };
};
