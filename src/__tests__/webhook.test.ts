import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { verifyBlandSignature } from "../lib/webhook.js";

describe("verifyBlandSignature", () => {
  it("returns true for a valid HMAC-SHA256 signature", () => {
    const secret = "test-secret";
    const body = '{"call_id":"abc123"}';
    const signature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    expect(verifyBlandSignature(body, signature, secret)).toBe(true);
  });

  it("returns false for an invalid signature", () => {
    const secret = "test-secret";
    const body = '{"call_id":"abc123"}';
    const wrongSignature = "a".repeat(64);

    expect(verifyBlandSignature(body, wrongSignature, secret)).toBe(false);
  });

  it("returns false when signature has wrong length", () => {
    const secret = "test-secret";
    const body = '{"call_id":"abc123"}';

    expect(verifyBlandSignature(body, "tooshort", secret)).toBe(false);
  });
});
