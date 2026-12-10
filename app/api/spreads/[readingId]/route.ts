import { NextResponse } from "next/server";
import { getSpread, TarotRpcError } from "@/lib/tarot";
import { identitySession } from "@/lib/identity-session";
import { runWithRequestCorrelation } from "@/lib/correlation";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ readingId: string }> },
) {
  return runWithRequestCorrelation(request, async () => {
    const { readingId } = await params;
    if (!UUID.test(readingId)) {
      return NextResponse.json({ error: "invalid reading id" }, { status: 400 });
    }
    const session = await identitySession().catch(() => null);
    if (!session) {
      return NextResponse.json({ error: "sign in required" }, { status: 401 });
    }
    try {
      return NextResponse.json(await getSpread(readingId, session.accessToken));
    } catch (error) {
      if (error instanceof TarotRpcError) {
        const message = error.status === 404 ? "reading not found" : "tarot service unavailable";
        return NextResponse.json({ error: message }, { status: error.status });
      }
      return NextResponse.json({ error: "tarot service unavailable" }, { status: 502 });
    }
  });
}
