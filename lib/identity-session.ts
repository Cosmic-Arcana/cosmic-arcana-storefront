import { cookies } from "next/headers";
import { decodeJwt } from "jose";
import type { NextResponse } from "next/server";

type ResponseCookies = NextResponse["cookies"];

export const IDENTITY_ACCESS_COOKIE = "identity_access_token";
export const IDENTITY_REFRESH_COOKIE = "identity_refresh_token";

export interface IdentityTokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_expires_in: number;
  scope: string;
}

export interface IdentitySession {
  accessToken: string;
  subject: string;
}

export const identityBaseUrl = (): string | null =>
  process.env.IDENTITY_BASE_URL?.replace(/\/$/, "") || null;

export const isSameOriginRequest = (request: Request): boolean => {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
};

export const identitySession = async (): Promise<IdentitySession | null> => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(IDENTITY_ACCESS_COOKIE)?.value;
  if (!accessToken) return null;
  try {
    return { accessToken, subject: tokenSubject(accessToken) };
  } catch {
    return null;
  }
};

export const tokenSubject = (accessToken: string): string => {
  const subject = decodeJwt(accessToken).sub;
  if (typeof subject !== "string" || subject.length === 0) {
    throw new Error("Identity access token has no subject");
  }
  return subject;
};

export const isTokenPair = (value: unknown): value is IdentityTokenPair => {
  if (!value || typeof value !== "object") return false;
  const pair = value as Record<string, unknown>;
  return (
    typeof pair.access_token === "string" &&
    typeof pair.refresh_token === "string" &&
    pair.token_type === "Bearer" &&
    typeof pair.expires_in === "number" &&
    typeof pair.refresh_expires_in === "number" &&
    typeof pair.scope === "string"
  );
};

export const applyTokenPair = (cookiesToSet: ResponseCookies, pair: IdentityTokenPair): void => {
  const common = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
  tokenSubject(pair.access_token);
  cookiesToSet.set(IDENTITY_ACCESS_COOKIE, pair.access_token, {
    ...common,
    maxAge: pair.expires_in,
  });
  cookiesToSet.set(IDENTITY_REFRESH_COOKIE, pair.refresh_token, {
    ...common,
    maxAge: pair.refresh_expires_in,
  });
};

export const clearIdentityCookies = (cookiesToClear: ResponseCookies): void => {
  for (const name of [IDENTITY_ACCESS_COOKIE, IDENTITY_REFRESH_COOKIE]) {
    cookiesToClear.set(name, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
};
