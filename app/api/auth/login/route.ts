import { NextResponse } from "next/server";
import { requestCorrelationHeaders } from "@/lib/correlation";
import {
  applyTokenPair,
  identityBaseUrl,
  isSameOriginRequest,
  isTokenPair,
} from "../../../../lib/identity-session";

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
    const identityResponse = await fetch(`${baseUrl}/account/login`, {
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
    const result: unknown = await identityResponse.json().catch(() => null);
    if (!identityResponse.ok || !isTokenPair(result)) {
      const status = identityResponse.ok
        ? 502
        : identityResponse.status >= 500
          ? 503
          : identityResponse.status;
      return NextResponse.json(
        {
          error: identityResponse.ok
            ? "identity returned an invalid token response"
            : identityResponse.status === 401
              ? "invalid credentials"
              : "identity rejected the login request",
        },
        { status },
      );
    }

    const response = NextResponse.json({ signedIn: true });
    applyTokenPair(response.cookies, result);
    return response;
  } catch {
    return NextResponse.json({ error: "identity is temporarily unavailable" }, { status: 503 });
  }
}
