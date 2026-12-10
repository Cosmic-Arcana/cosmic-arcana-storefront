import { decodeJwt } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { RPC_CORRELATION_ID_METADATA_KEY } from "@cosmic-arcana/contracts";
import { resolveCorrelationId } from "@cosmic-arcana/sdk";
import {
  applyTokenPair,
  IDENTITY_ACCESS_COOKIE,
  IDENTITY_REFRESH_COOKIE,
  identityBaseUrl,
  isTokenPair,
} from "@/lib/identity-session";

export async function proxy(request: NextRequest) {
  const correlationId = resolveCorrelationId(request.headers.get(RPC_CORRELATION_ID_METADATA_KEY));
  const continueRequest = () => {
    const headers = new Headers(request.headers);
    headers.set(RPC_CORRELATION_ID_METADATA_KEY, correlationId);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set(RPC_CORRELATION_ID_METADATA_KEY, correlationId);
    return response;
  };

  if (request.nextUrl.pathname.startsWith("/api/auth/")) return continueRequest();

  const accessToken = request.cookies.get(IDENTITY_ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(IDENTITY_REFRESH_COOKIE)?.value;
  if (accessToken) {
    try {
      const { exp } = decodeJwt(accessToken);
      if (typeof exp === "number" && exp > Math.floor(Date.now() / 1_000) + 30) {
        return continueRequest();
      }
    } catch {
      // An unreadable access token is treated as expired; Identity will validate all tokens it receives.
    }
  }
  if (!refreshToken) return continueRequest();

  const baseUrl = identityBaseUrl();
  if (!baseUrl) return continueRequest();

  try {
    const identityResponse = await fetch(`${baseUrl}/oauth2/token`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        [RPC_CORRELATION_ID_METADATA_KEY]: correlationId,
      },
      body: JSON.stringify({ grant_type: "refresh_token", refresh_token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    const result: unknown = await identityResponse.json().catch(() => null);
    if (!identityResponse.ok || !isTokenPair(result)) return continueRequest();

    request.cookies.set(IDENTITY_ACCESS_COOKIE, result.access_token);
    request.cookies.set(IDENTITY_REFRESH_COOKIE, result.refresh_token);
    const response = continueRequest();
    applyTokenPair(response.cookies, result);
    return response;
  } catch {
    return continueRequest();
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
