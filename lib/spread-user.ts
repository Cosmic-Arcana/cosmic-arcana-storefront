import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const resolveSpreadUserId = (sub: string | undefined): string | null => {
  if (sub && UUID.test(sub)) return sub;
  return null;
};

export const newIdempotencyKey = (): string =>
  `w${Date.now().toString(36)}${randomUUID().replace(/-/g, "").slice(0, 10)}`;
