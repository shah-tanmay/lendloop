import { v } from "convex/values";
import { actorFor, displayNameFrom, findUser, requireAdmin, requireUser } from "./authz";
import { mutation, query } from "./_generated/server";
import { adminUserValidator, userSummaryValidator } from "./validators";

const samples = [
  {
    name: "Cordless drill",
    category: "power tools" as const,
    condition: "good" as const,
    description: "18V drill with two batteries. The chuck key is in the case.",
  },
  {
    name: "Hedge shears",
    category: "garden" as const,
    condition: "like new" as const,
    description: "Bypass shears for a small hedge. Wipe the blades after use.",
  },
  {
    name: "Dutch oven",
    category: "kitchen" as const,
    condition: "fair" as const,
    description: "6-quart enamel pot. The rim has a small chip.",
  },
];

export const me = query({
  args: {},
  returns: v.union(userSummaryValidator, v.null()),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await findUser(ctx, identity.subject);
    if (!user) return null;
    const actor = actorFor(identity, user);
    return {
      id: user._id,
      role: actor.role,
      trustedLender: user.trustedLender,
      displayName: user.displayName,
    };
  },
});

export const ensureCurrentUser = mutation({
  args: {},
  returns: userSummaryValidator,
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthenticated");
    const existing = await findUser(ctx, identity.subject);
    const displayName = displayNameFrom(identity);
    const userId = existing
      ? existing._id
      : await ctx.db.insert("users", {
          clerkId: identity.subject,
          role: "user",
          trustedLender: false,
          displayName,
        });
    const stored = existing ?? (await ctx.db.get("users", userId));
    if (!stored) throw new Error("Profile not synced");
    const actor = actorFor(identity, stored);
    if (stored.role !== actor.role || stored.displayName !== displayName) {
      await ctx.db.patch("users", stored._id, { role: actor.role, displayName });
    }
    return {
      id: stored._id,
      role: actor.role,
      trustedLender: stored.trustedLender,
      displayName,
    };
  },
});

export const addSamples = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { user } = await requireUser(ctx);
    const existing = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .take(100);
    if (existing.some((tool) => !tool.deleted)) return 0;
    for (const sample of samples) {
      await ctx.db.insert("tools", { ownerId: user._id, ...sample, deleted: false });
    }
    return samples.length;
  },
});

export const adminListUsers = query({
  args: {},
  returns: v.array(adminUserValidator),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").take(100);
    const tools = await ctx.db.query("tools").take(100);
    return users
      .map((user) => ({
        id: user._id,
        displayName: user.displayName,
        role: user.role,
        trustedLender: user.trustedLender,
        activeListings: tools.filter((tool) => tool.ownerId === user._id && !tool.deleted).length,
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get("users", args.userId);
    if (!user) throw new Error("User not found");
    await ctx.db.patch("users", user._id, { trustedLender: args.trusted });
    return null;
  },
});
