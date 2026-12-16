import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { newIdempotencyKey, resolveSpreadUserId } from "./spread-user.ts";

describe("resolveSpreadUserId", () => {
  it("accepts the uuid identity issues as the token subject", () => {
    const sub = "0b9f5f0e-1d3a-4c5e-9a43-3d8c1e7b6a21";
    assert.equal(resolveSpreadUserId(sub), sub);
  });

  it("is nobody for a missing or malformed subject", () => {
    assert.equal(resolveSpreadUserId(undefined), null);
    assert.equal(resolveSpreadUserId("github|42"), null);
  });
});

describe("newIdempotencyKey", () => {
  it("is unique per call", () => {
    assert.notEqual(newIdempotencyKey(), newIdempotencyKey());
  });
});
