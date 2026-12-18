import { describe, expect, it } from "vitest";
import { DomainError } from "../src/domain/errors";
import {
  assertAutomationMessage,
  assertDateRange,
  assertListingInput,
  assertNoApprovedOverlap,
  assertNoCreateOverlap,
  availabilityFor,
  isOverdueLoan,
  overdueDays,
  rangesOverlap,
  toPublicTool,
  type LoanSpan,
} from "../src/domain/lending";
import { formatActivity, formatRelative } from "../src/domain/time";

const approved: LoanSpan = {
  id: "loan-a",
  startDate: "2026-01-01",
  endDate: "2026-01-05",
  status: "approved",
};

describe("lending rules", () => {
  it("requires endDate on or after startDate and real calendar dates", () => {
    expect(() => assertDateRange("2026-01-05", "2026-01-01")).toThrow(/endDate must be on or after startDate/);
    expect(() => assertDateRange("2026-02-31", "2026-03-01")).toThrow(DomainError);
    expect(() => assertDateRange("2026-01-05", "2026-01-05")).not.toThrow();
  });

  it("treats date ranges as inclusive and ignores terminal loans", () => {
    expect(rangesOverlap("2026-01-01", "2026-01-05", "2026-01-05", "2026-01-06")).toBe(true);
    expect(rangesOverlap("2026-01-01", "2026-01-05", "2026-01-06", "2026-01-08")).toBe(false);
    const loans: LoanSpan[] = [
      approved,
      { id: "loan-b", startDate: "2026-01-01", endDate: "2026-01-05", status: "returned" },
      { id: "loan-c", startDate: "2026-01-01", endDate: "2026-01-05", status: "declined" },
      { id: "loan-d", startDate: "2026-02-01", endDate: "2026-02-02", status: "pending" },
    ];
    expect(() => assertNoCreateOverlap(loans, "2026-01-04", "2026-01-04")).toThrow(/pending or approved/);
    expect(() => assertNoCreateOverlap(loans, "2026-01-06", "2026-01-07")).not.toThrow();
    expect(() => assertNoCreateOverlap(loans, "2026-02-02", "2026-02-03")).toThrow(/pending or approved/);
    expect(() => assertNoApprovedOverlap(loans, "2026-01-05", "2026-01-05")).toThrow(/approved loan/);
    expect(() => assertNoApprovedOverlap(loans, "2026-01-05", "2026-01-05", "loan-a")).not.toThrow();
    expect(() => assertNoApprovedOverlap(loans, "2026-02-01", "2026-02-02")).not.toThrow();
  });

  it("derives availability and overdue state from approved dates", () => {
    expect(availabilityFor([approved], "2026-01-05")).toBe("On Loan");
    expect(availabilityFor([approved], "2026-01-06")).toBe("Available");
    expect(availabilityFor([{ ...approved, status: "pending" }], "2026-01-02")).toBe("Available");
    expect(isOverdueLoan(approved, "2026-01-05")).toBe(false);
    expect(isOverdueLoan(approved, "2026-01-07")).toBe(true);
    expect(overdueDays("2026-01-05", "2026-01-07")).toBe(2);
    expect(isOverdueLoan({ ...approved, status: "returned" }, "2026-01-09")).toBe(false);
  });

  it("projects public tools to name and category only", () => {
    const projected = toPublicTool({
      name: "Hedge shears",
      category: "garden",
      ownerId: "user_secret",
      description: "Sharp",
      email: "a@example.com",
    });
    expect(projected).toEqual({ name: "Hedge shears", category: "garden" });
    expect(Object.keys(projected).sort()).toEqual(["category", "name"]);
  });

  it("validates listing fields and automation messages", () => {
    expect(
      assertListingInput({
        name: "  Drill  ",
        category: "power tools",
        condition: "good",
        description: "Cordless",
      }),
    ).toEqual({
      name: "Drill",
      category: "power tools",
      condition: "good",
      description: "Cordless",
    });
    expect(() =>
      assertListingInput({ name: "Saw", category: "tools", condition: "good", description: "x" }),
    ).toThrow(/Unknown category/);
    expect(assertAutomationMessage("request_notification", "Request notification sent")).toBe(
      "Request notification sent",
    );
    expect(assertAutomationMessage("overdue_reminder", "Overdue reminder sent")).toBe("Overdue reminder sent");
    expect(() => assertAutomationMessage("overdue_reminder", "email them at a@example.com")).toThrow(DomainError);
  });

  it("formats activity the way the loan cards read it", () => {
    const now = Date.parse("2026-06-01T12:00:00.000Z");
    expect(formatRelative(now - 2 * 60_000, now)).toBe("2m ago");
    expect(formatRelative(now - 2 * 86_400_000, now)).toBe("2 days ago");
    expect(formatActivity("Request notification sent", now - 2 * 60_000, now)).toBe(
      "Request notification sent 2m ago",
    );
    expect(formatActivity("Overdue reminder sent", now - 2 * 86_400_000, now)).toBe(
      "Overdue reminder sent 2 days ago",
    );
  });
});
