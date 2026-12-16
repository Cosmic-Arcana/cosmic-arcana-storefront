import { NextResponse } from "next/server";

import { deleteOutcome, historyBaseUrl, isSpreadId } from "../../../../lib/history";
import { identitySession } from "../../../../lib/identity-session";

const UPSTREAM_TIMEOUT_MS = Number(process.env.HISTORY_TIMEOUT_MS ?? 5_000);

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ spreadId: string }> },
) {
  const { spreadId } = await params;
  const base = historyBaseUrl();
  if (!base) {
    return NextResponse.json({ error: "history unconfigured" }, { status: 503 });
  }
  if (!isSpreadId(spreadId)) {
    return NextResponse.json({ error: "invalid reading id" }, { status: 400 });
  }

  const session = await identitySession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "sign in required" }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/spread-history/${spreadId}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${session.accessToken}` },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    // A history service that is down must not surface as a 500 from our own api.
    return NextResponse.json({ error: "history unreachable" }, { status: 502 });
  }

  const outcome = deleteOutcome(upstream.status);
  return NextResponse.json(outcome.body, { status: outcome.status });
}
