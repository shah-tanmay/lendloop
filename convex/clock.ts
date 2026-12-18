import { v } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { todayUtc } from "../src/domain/time";

type ReadCtx = QueryCtx | MutationCtx;

export async function stampToday(ctx: MutationCtx): Promise<string> {
  const day = todayUtc();
  const existing = await ctx.db
    .query("calendar")
    .withIndex("by_key", (q) => q.eq("key", "today"))
    .unique();
  if (!existing) {
    await ctx.db.insert("calendar", { key: "today", day });
  } else if (existing.day !== day) {
    await ctx.db.patch("calendar", existing._id, { day });
  }
  return day;
}

export async function readToday(ctx: ReadCtx): Promise<string | null> {
  const existing = await ctx.db
    .query("calendar")
    .withIndex("by_key", (q) => q.eq("key", "today"))
    .unique();
  return existing?.day ?? null;
}

export const ensureToday = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => stampToday(ctx),
});

export const stampTodayInternal = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await stampToday(ctx);
    return null;
  },
});
