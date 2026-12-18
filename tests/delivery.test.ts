import { describe, expect, it, vi } from "vitest";
import { AUTOMATION_EVENT_PATH } from "../src/domain/constants";
import { deliverSignedJson } from "../src/domain/delivery";
import { canonicalJson, verifySignedRequest } from "../src/domain/hmac";

describe("signed delivery", () => {
  it("retries server errors and then sends a verifiable signature", async () => {
    const calls: { headers: Record<string, string>; body?: string }[] = [];
    const fetchImpl = vi.fn(async (_url: string, init: { headers: Record<string, string>; body?: string }) => {
      calls.push(init);
      return calls.length < 3 ? { ok: false, status: 503 } : { ok: true, status: 200 };
    });
    const body = { loanId: "jd7loanid1", status: "pending" };
    await deliverSignedJson({
      url: "https://n8n.example/webhook/lendloop/request-notification",
      secret: "test-secret",
      method: "POST",
      path: "/webhook/lendloop/request-notification",
      body,
      fetchImpl,
      now: () => Date.parse("2026-06-01T12:00:00.000Z"),
      sleep: async () => {},
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const rawBody = canonicalJson(body);
    expect(calls[2]?.body).toBe(rawBody);
    expect(
      verifySignedRequest({
        secret: "test-secret",
        timestampHeader: calls[2]?.headers["X-LendLoop-Timestamp"] ?? null,
        signatureHeader: calls[2]?.headers["X-LendLoop-Signature"] ?? null,
        method: "POST",
        path: "/webhook/lendloop/request-notification",
        rawBody,
        nowMs: Date.parse("2026-06-01T12:00:00.000Z"),
      }).ok,
    ).toBe(true);
    expect(AUTOMATION_EVENT_PATH).toBe("/api/n8n/automation-event");
  });

  it("does not retry a rejected signature response", async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 401 }));
    await expect(
      deliverSignedJson({
        url: "https://example.test",
        secret: "test-secret",
        method: "GET",
        path: "/api/n8n/overdue-loans",
        fetchImpl,
        sleep: async () => {},
      }),
    ).rejects.toThrow(/HTTP 401/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
