import { NextResponse } from "next/server";
import { requestCorrelationHeaders } from "@/lib/correlation";
import { identityBaseUrl, isSameOriginRequest } from "../../../../lib/identity-session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "cross-origin request rejected" }, { status: 403 });
  }
  const baseUrl = identityBaseUrl();
  if (!baseUrl) return NextResponse.json({ error: "identity is not configured" }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "email and password are required" }, { status: 400 });
  }
  if (
    !body ||
    typeof body !== "object" ||
    typeof (body as Record<string, unknown>).email !== "string" ||
    typeof (body as Record<string, unknown>).password !== "string"
  ) {
    return NextResponse.json({ error: "email and password are required" }, { status: 400 });
  }

  try {
    const identityResponse = await fetch(`${baseUrl}/account/register`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...requestCorrelationHeaders(request),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const result = await identityResponse.json().catch(() => null);
    return NextResponse.json(result, { status: identityResponse.status });
  } catch {
    return NextResponse.json({ error: "identity is temporarily unavailable" }, { status: 503 });
  }
}
