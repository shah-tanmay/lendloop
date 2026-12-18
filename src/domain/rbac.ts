import type { LoanStatus } from "./constants";
import { DomainError } from "./errors";

export type Role = "admin" | "user";

export type Actor = {
  userId: string;
  role: Role;
};

export function parseAdminAllowlist(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function resolveRole(input: {
  jwtRole?: unknown;
  metadataRole?: unknown;
  storedRole?: Role | null;
  clerkId?: string | null;
  adminAllowlist?: readonly string[];
}): Role {
  if (input.jwtRole === "admin" || input.metadataRole === "admin") return "admin";
  if (input.storedRole === "admin") return "admin";
  if (input.clerkId && input.adminAllowlist?.includes(input.clerkId)) return "admin";
  return "user";
}

export function readRoleClaims(identity: { role?: unknown; metadata?: unknown } | null): {
  jwtRole?: unknown;
  metadataRole?: unknown;
} {
  const metadata = identity?.metadata;
  const metadataRole =
    metadata && typeof metadata === "object" && metadata !== null && "role" in metadata
      ? (metadata as { role?: unknown }).role
      : undefined;
  return { jwtRole: identity?.role, metadataRole };
}

function assertActor(actor: Actor | null): asserts actor is Actor {
  if (!actor) throw new DomainError("Unauthenticated");
}

export function assertAdmin(actor: Actor | null): asserts actor is Actor {
  assertActor(actor);
  if (actor.role !== "admin") throw new DomainError("Admin only");
}

export function assertCanEditListing(actor: Actor | null, ownerId: string): void {
  assertActor(actor);
  if (actor.userId !== ownerId) throw new DomainError("You can only edit your own listings");
}

export function assertCanDeleteListing(actor: Actor | null, ownerId: string): void {
  assertActor(actor);
  if (actor.role === "admin" || actor.userId === ownerId) return;
  throw new DomainError("You can only delete your own listings");
}

export function assertCanRequestBorrow(actor: Actor | null, ownerId: string): void {
  assertActor(actor);
  if (actor.userId === ownerId) throw new DomainError("You cannot borrow your own tool");
}

export function assertCanDecideLoan(actor: Actor | null, lenderId: string): void {
  assertActor(actor);
  if (actor.userId !== lenderId) {
    throw new DomainError("Only the lender can decide this request");
  }
}

export function assertCanMarkReturned(actor: Actor | null, lenderId: string, status: LoanStatus): void {
  assertCanDecideLoan(actor, lenderId);
  if (status !== "approved") throw new DomainError("Only an approved loan can be marked returned");
}

export function assertCanCancelRequest(actor: Actor | null, borrowerId: string, status: LoanStatus): void {
  assertActor(actor);
  if (actor.userId !== borrowerId) throw new DomainError("You can only cancel your own requests");
  if (status !== "pending") throw new DomainError("Only a pending request can be cancelled");
}
