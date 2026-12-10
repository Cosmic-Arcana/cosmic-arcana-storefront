import { NextResponse } from "next/server";

import { decideAsk } from "@/lib/ask";
import { allowRequest } from "@/lib/rate-limit";
import { resolveSpreadUserId } from "@/lib/spread-user";
import { identitySession } from "@/lib/identity-session";
import { createSpread, TarotRpcError, tarotRpcConfigured } from "@/lib/tarot";
import { runWithRequestCorrelation } from "@/lib/correlation";

export const runtime = "nodejs";

const clientKey = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
  request.headers.get("x-real-ip") ||
  "local";

const readJson = async (request: Request): Promise<unknown> => {
  try {
    return await request.json();
  } catch {
    return null;
  }
};

export async function POST(request: Request) {
  return runWithRequestCorrelation(request, async () => {
    const allowed = allowRequest(clientKey(request));
    const configured = tarotRpcConfigured();
    // Only read the body once the request has earned it; a flood never reaches the parser.
    const payload = allowed && configured ? await readJson(request) : null;
    const session = await identitySession().catch(() => null);

    const decision = decideAsk({
      payload,
      allowed,
      configured,
      userId: resolveSpreadUserId(session?.subject),
    });

    switch (decision.kind) {
      case "rate-limited":
        return NextResponse.json({ error: "rate limited" }, { status: 429 });
      case "unconfigured":
        return NextResponse.json({ error: "tarot unconfigured" }, { status: 503 });
      case "invalid":
        return NextResponse.json({ error: decision.reason }, { status: 400 });
      case "signed-out":
        return NextResponse.json({ error: "sign in required" }, { status: 401 });
      default:
        break;
    }

    try {
      const spread = await createSpread(decision.question, session!.accessToken);
      return NextResponse.json(spread);
    } catch (error) {
      const status = error instanceof TarotRpcError ? error.status : 502;
      const message =
        status === 503
          ? "reading generation temporarily unavailable"
          : "reading service temporarily unavailable";
      return NextResponse.json({ error: message }, { status });
    }
  });
}
