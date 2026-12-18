import { describe, expect, it } from "vitest";
import { DomainError } from "../src/domain/errors";
import { decideIdempotentWrite, notifyIdempotencyKey, overdueIdempotencyKey } from "../src/domain/idempotency";

describe("idempotency", () => {
  it("builds stable notification and overdue keys", () => {
    expect(notifyIdempotencyKey("jd7loanid1", "pending")).toBe("notify:jd7loanid1:pending");
    expect(overdueIdempotencyKey("jd7loanid1", "2026-12-18")).toBe("overdue:jd7loanid1:2026-12-18");
    expect(() => overdueIdempotencyKey("jd7loanid1", "2026-02-31")).toThrow(DomainError);
    expect(() => notifyIdempotencyKey("bad id", "pending")).toThrow(DomainError);
  });

  it("returns the existing record for a duplicate key and accepts a fresh one", () => {
    const existing = { id: "event1", message: "Request notification sent" };
    expect(decideIdempotentWrite(existing, "notify:jd7loanid1:pending")).toEqual({
      duplicate: true,
      record: existing,
    });
    expect(decideIdempotentWrite(null, "notify:jd7loanid1:pending")).toEqual({
      duplicate: false,
      key: "notify:jd7loanid1:pending",
    });
    expect(() => decideIdempotentWrite(null, "short")).toThrow(DomainError);
    expect(() => decideIdempotentWrite(null, "has space")).toThrow(DomainError);
  });
});
