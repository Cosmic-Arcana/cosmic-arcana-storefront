import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requestCorrelationHeaders } from "@/lib/correlation";
import {
  clearIdentityCookies,
  IDENTITY_REFRESH_COOKIE,
  identityBaseUrl,
  isSameOriginRequest,
} from "../../../../lib/identity-session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "cross-origin request rejected" }, { status: 403 });
  }
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(IDENTITY_REFRESH_COOKIE)?.value;
  const baseUrl = identityBaseUrl();

  if (refreshToken && baseUrl) {
    await fetch(`${baseUrl}/oauth2/revoke`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...requestCorrelationHeaders(request),
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    }).catch(() => undefined);
  }

  const response = NextResponse.redirect(
    new URL("/", process.env.APP_BASE_URL ?? "http://localhost:3000"),
  );
  clearIdentityCookies(response.cookies);
  return response;
}
