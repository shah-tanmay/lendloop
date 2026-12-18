import { describe, expect, it } from "vitest";
import { DomainError } from "../src/domain/errors";
import {
  assertAdmin,
  assertCanCancelRequest,
  assertCanDecideLoan,
  assertCanDeleteListing,
  assertCanEditListing,
  assertCanMarkReturned,
  assertCanRequestBorrow,
  parseAdminAllowlist,
  resolveRole,
  type Actor,
} from "../src/domain/rbac";

const lender: Actor = { userId: "lender", role: "user" };
const borrower: Actor = { userId: "borrower", role: "user" };
const admin: Actor = { userId: "admin", role: "admin" };

describe("rbac", () => {
  it("resolves admin from a JWT claim, metadata, stored role, or allowlist", () => {
    expect(resolveRole({})).toBe("user");
    expect(resolveRole({ jwtRole: "admin" })).toBe("admin");
    expect(resolveRole({ metadataRole: "admin" })).toBe("admin");
    expect(resolveRole({ storedRole: "admin" })).toBe("admin");
    expect(resolveRole({ clerkId: "user_123", adminAllowlist: ["user_123"] })).toBe("admin");
    expect(resolveRole({ jwtRole: "Admin", storedRole: "user" })).toBe("user");
    expect(parseAdminAllowlist(" user_a, user_b ,")).toEqual(["user_a", "user_b"]);
    expect(parseAdminAllowlist(undefined)).toEqual([]);
  });

  it("lets members change only their own listings, and lets admins delete any listing", () => {
    expect(() => assertCanEditListing(lender, "lender")).not.toThrow();
    expect(() => assertCanEditListing(admin, "lender")).toThrow(DomainError);
    expect(() => assertCanEditListing(null, "lender")).toThrow(/Unauthenticated/);
    expect(() => assertCanDeleteListing(lender, "lender")).not.toThrow();
    expect(() => assertCanDeleteListing(borrower, "lender")).toThrow(/only delete your own/);
    expect(() => assertCanDeleteListing(admin, "lender")).not.toThrow();
    expect(() => assertAdmin(lender)).toThrow(/Admin only/);
    expect(() => assertAdmin(admin)).not.toThrow();
  });

  it("limits borrow decisions to the lender and cancellations to the borrower", () => {
    expect(() => assertCanRequestBorrow(borrower, "lender")).not.toThrow();
    expect(() => assertCanRequestBorrow(lender, "lender")).toThrow(/own tool/);
    expect(() => assertCanDecideLoan(lender, "lender")).not.toThrow();
    expect(() => assertCanDecideLoan(borrower, "lender")).toThrow(/Only the lender/);
    expect(() => assertCanDecideLoan(admin, "lender")).toThrow(/Only the lender/);
    expect(() => assertCanMarkReturned(lender, "lender", "approved")).not.toThrow();
    expect(() => assertCanMarkReturned(lender, "lender", "pending")).toThrow(/approved loan/);
    expect(() => assertCanCancelRequest(borrower, "borrower", "pending")).not.toThrow();
    expect(() => assertCanCancelRequest(lender, "borrower", "pending")).toThrow(/your own requests/);
    expect(() => assertCanCancelRequest(borrower, "borrower", "approved")).toThrow(/pending request/);
  });
});
