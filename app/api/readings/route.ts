import { NextResponse } from "next/server";

import { fetchHistoryPage, historyBaseUrl } from "../../../lib/history";
import { identitySession } from "../../../lib/identity-session";

export async function GET() {
  if (!historyBaseUrl()) {
    return NextResponse.json({ error: "history unconfigured" }, { status: 503 });
  }
  const session = await identitySession().catch(() => null);
  if (!session) {
    return NextResponse.json({ error: "sign in required" }, { status: 401 });
  }
  try {
    return NextResponse.json(await fetchHistoryPage(session.accessToken));
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "history failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
