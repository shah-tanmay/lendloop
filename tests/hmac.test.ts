import { createHash, createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildSigningPayload,
  canonicalJson,
  hmacSha256Hex,
  signRequest,
  timingSafeEqual,
  verifySignedRequest,
  type VerifyResult,
} from "../src/domain/hmac";

const NOW = Date.parse("2026-06-01T12:00:00.000Z");
const TIMESTAMP = String(Math.floor(NOW / 1000));

function reasonOf(result: VerifyResult): string {
  if (result.ok) throw new Error("expected a rejected signature");
  return result.reason;
}

describe("hmac", () => {
  it("matches SHA-256 and HMAC-SHA256 test vectors", () => {
    expect(hmacSha256Hex("key", "")).toBe(createHmac("sha256", "key").update("").digest("hex"));
    expect(hmacSha256Hex("key", "The quick brown fox jumps over the lazy dog")).toBe(
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
    expect(createHash("sha256").update("abc").digest("hex")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("matches Node crypto for random keys and messages", () => {
    for (let index = 0; index < 40; index += 1) {
      const secret = randomBytes(1 + (index % 90)).toString("utf8");
      const message = randomBytes(index * 5).toString("utf8");
      expect(hmacSha256Hex(secret, message)).toBe(createHmac("sha256", secret).update(message).digest("hex"));
    }
  });

  it("canonicalizes objects with stable key order", () => {
    expect(canonicalJson({ b: 1, a: "x" })).toBe(canonicalJson({ a: "x", b: 1 }));
    expect(canonicalJson({ b: 1, a: "x" })).toBe('{"a":"x","b":1}');
    expect(canonicalJson({ nested: { z: true, a: ["q"] } })).toBe('{"nested":{"a":["q"],"z":true}}');
  });

  it("signs and verifies a request", () => {
    const rawBody = canonicalJson({ event: "loan.status_changed", status: "pending" });
    const signature = signRequest({
      secret: "test-secret",
      timestamp: TIMESTAMP,
      method: "post",
      path: "/webhook/lendloop/request-notification/",
      rawBody,
    });
    expect(
      verifySignedRequest({
        secret: "test-secret",
        timestampHeader: TIMESTAMP,
        signatureHeader: signature.toUpperCase(),
        method: "POST",
        path: "/webhook/lendloop/request-notification",
        rawBody,
        nowMs: NOW,
      }),
    ).toEqual({ ok: true });
    expect(buildSigningPayload({
      timestamp: TIMESTAMP,
      method: "POST",
      path: "/webhook/lendloop/request-notification",
      rawBody,
    })).toContain(".POST.");
  });

  it("rejects a tampered body, wrong secret, wrong path, and wrong method", () => {
    const rawBody = canonicalJson({ loanId: "abc12345" });
    const signature = signRequest({
      secret: "test-secret",
      timestamp: TIMESTAMP,
      method: "POST",
      path: "/api/n8n/automation-event",
      rawBody,
    });
    const base = {
      secret: "test-secret",
      timestampHeader: TIMESTAMP,
      signatureHeader: signature,
      method: "POST",
      path: "/api/n8n/automation-event",
      rawBody,
      nowMs: NOW,
    };
    expect(verifySignedRequest({ ...base, rawBody: canonicalJson({ loanId: "zzzzzzzz" }) }).ok).toBe(false);
    expect(reasonOf(verifySignedRequest({ ...base, secret: "other-secret" }))).toBe("signature mismatch");
    expect(verifySignedRequest({ ...base, path: "/api/n8n/reminder-status" }).ok).toBe(false);
    expect(verifySignedRequest({ ...base, method: "GET" }).ok).toBe(false);
  });

  it("rejects timestamps outside the replay window and malformed signatures", () => {
    const rawBody = "";
    const signature = signRequest({
      secret: "test-secret",
      timestamp: TIMESTAMP,
      method: "GET",
      path: "/api/n8n/overdue-loans",
      rawBody,
    });
    expect(
      reasonOf(
        verifySignedRequest({
          secret: "test-secret",
          timestampHeader: TIMESTAMP,
          signatureHeader: signature,
          method: "GET",
          path: "/api/n8n/overdue-loans",
          rawBody,
          nowMs: NOW + 301_000,
        }),
      ),
    ).toBe("timestamp outside replay window");
    expect(
      verifySignedRequest({
        secret: "test-secret",
        timestampHeader: TIMESTAMP,
        signatureHeader: signature,
        method: "GET",
        path: "/api/n8n/overdue-loans",
        rawBody,
        nowMs: NOW - 300_000,
      }).ok,
    ).toBe(true);
    expect(
      reasonOf(
        verifySignedRequest({
          secret: "test-secret",
          timestampHeader: "not-a-time",
          signatureHeader: signature,
          method: "GET",
          path: "/api/n8n/overdue-loans",
          rawBody,
          nowMs: NOW,
        }),
      ),
    ).toBe("invalid timestamp");
    expect(
      reasonOf(
        verifySignedRequest({
          secret: "test-secret",
          timestampHeader: TIMESTAMP,
          signatureHeader: "v1=abcd",
          method: "GET",
          path: "/api/n8n/overdue-loans",
          rawBody,
          nowMs: NOW,
        }),
      ),
    ).toBe("malformed signature");
    expect(
      reasonOf(
        verifySignedRequest({
          secret: "",
          timestampHeader: TIMESTAMP,
          signatureHeader: signature,
          method: "GET",
          path: "/api/n8n/overdue-loans",
          rawBody,
          nowMs: NOW,
        }),
      ),
    ).toBe("secret not configured");
  });

  it("compares equal strings and rejects different lengths", () => {
    expect(timingSafeEqual("v1=abc", "v1=abc")).toBe(true);
    expect(timingSafeEqual("v1=abc", "v1=abd")).toBe(false);
    expect(timingSafeEqual("v1=abc", "v1=abcd")).toBe(false);
  });
});
