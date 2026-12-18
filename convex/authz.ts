import type { UserIdentity } from "convex/server";
import type { Doc } from "./_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "./_generated/server";
import { parseAdminAllowlist, readRoleClaims, resolveRole, type Actor } from "../src/domain/rbac";

type ReadCtx = QueryCtx | MutationCtx;

export type Authed = {
  identity: UserIdentity;
  user: Doc<"users">;
  actor: Actor;
};

export async function findUser(ctx: ReadCtx, clerkId: string): Promise<Doc<"users"> | null> {
  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", clerkId))
    .unique();
}

export function actorFor(identity: UserIdentity, user: Doc<"users">): Actor {
  const claims = readRoleClaims(identity as UserIdentity & { role?: unknown; metadata?: unknown });
  return {
    userId: user._id,
    role: resolveRole({
      ...claims,
      storedRole: user.role,
      clerkId: identity.subject,
      adminAllowlist: parseAdminAllowlist(env.ADMIN_CLERK_IDS),
    }),
  };
}

export async function requireUser(ctx: ReadCtx): Promise<Authed> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Unauthenticated");
  const user = await findUser(ctx, identity.subject);
  if (!user) throw new Error("Profile not synced");
  return { identity, user, actor: actorFor(identity, user) };
}

export async function requireAdmin(ctx: ReadCtx): Promise<Authed> {
  const authed = await requireUser(ctx);
  if (authed.actor.role !== "admin") throw new Error("Admin only");
  return authed;
}

export function displayNameFrom(identity: UserIdentity): string {
  const name = identity.name?.trim() || identity.givenName?.trim() || identity.nickname?.trim() || "Member";
  return name.slice(0, 80);
}
