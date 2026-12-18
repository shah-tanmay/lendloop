import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { availabilityFor, assertListingInput, toPublicTool, type LoanSpan } from "../src/domain/lending";
import { assertCanDeleteListing, assertCanEditListing } from "../src/domain/rbac";
import { requireAdmin, requireUser } from "./authz";
import { readToday } from "./clock";
import { raise } from "./raise";
import { mutation, query } from "./_generated/server";
import {
  adminListingValidator,
  browseToolValidator,
  categoryValidator,
  conditionValidator,
  ownedToolValidator,
  publicToolValidator,
} from "./validators";

type ReadCtx = QueryCtx | MutationCtx;

function toSpan(loan: Doc<"loans">): LoanSpan {
  return { id: loan._id, startDate: loan.startDate, endDate: loan.endDate, status: loan.status };
}

const LIST_LIMIT = 100;

async function loansForTools(ctx: ReadCtx, toolIds: Id<"tools">[]): Promise<Map<Id<"tools">, LoanSpan[]>> {
  const grouped = new Map<Id<"tools">, LoanSpan[]>();
  for (const toolId of toolIds) {
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", toolId))
      .order("desc")
      .take(LIST_LIMIT);
    grouped.set(toolId, loans.map(toSpan));
  }
  return grouped;
}

export const listAvailablePublic = query({
  args: {},
  returns: v.array(publicToolValidator),
  handler: async (ctx) => {
    const today = await readToday(ctx);
    if (!today) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_deleted", (q) => q.eq("deleted", false))
      .order("desc")
      .take(LIST_LIMIT);
    const loans = await loansForTools(ctx, tools.map((tool) => tool._id));
    const available = [];
    for (const tool of tools) {
      if (availabilityFor(loans.get(tool._id) ?? [], today) !== "Available") continue;
      available.push(toPublicTool(tool));
    }
    available.sort((left, right) => left.name.localeCompare(right.name) || left.category.localeCompare(right.category));
    return available;
  },
});

export const listBrowse = query({
  args: { category: v.optional(categoryValidator) },
  returns: v.array(browseToolValidator),
  handler: async (ctx, args) => {
    const { user } = await requireUser(ctx);
    const today = await readToday(ctx);
    if (!today) return [];
    const category = args.category;
    const tools = category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category_and_deleted", (q) => q.eq("category", category).eq("deleted", false))
          .order("desc")
          .take(LIST_LIMIT)
      : await ctx.db
          .query("tools")
          .withIndex("by_deleted", (q) => q.eq("deleted", false))
          .order("desc")
          .take(LIST_LIMIT);
    const loans = await loansForTools(ctx, tools.map((tool) => tool._id));
    const owners = new Map<Id<"users">, Doc<"users"> | null>();
    const cards = [];
    for (const tool of tools) {
      if (!owners.has(tool.ownerId)) owners.set(tool.ownerId, await ctx.db.get("users", tool.ownerId));
      const owner = owners.get(tool.ownerId);
      cards.push({
        id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availabilityFor(loans.get(tool._id) ?? [], today),
        trustedLender: owner?.trustedLender ?? false,
        ownerName: owner?.displayName ?? "Member",
        ownedByMe: tool.ownerId === user._id,
      });
    }
    cards.sort((left, right) => left.name.localeCompare(right.name));
    return cards;
  },
});

export const myListings = query({
  args: {},
  returns: v.array(ownedToolValidator),
  handler: async (ctx) => {
    const { user } = await requireUser(ctx);
    const today = await readToday(ctx);
    if (!today) return [];
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .take(LIST_LIMIT);
    const loans = await loansForTools(ctx, tools.map((tool) => tool._id));
    return tools
      .filter((tool) => !tool.deleted)
      .map((tool) => ({
        id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availabilityFor(loans.get(tool._id) ?? [], today),
      }))
      .sort((left, right) => left.name.localeCompare(right.name));
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  returns: v.id("tools"),
  handler: async (ctx, args) => {
    const { user } = await requireUser(ctx);
    try {
      const listing = assertListingInput(args);
      return await ctx.db.insert("tools", { ownerId: user._id, ...listing, deleted: false });
    } catch (error) {
      raise(error);
    }
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor } = await requireUser(ctx);
    const tool = await ctx.db.get("tools", args.toolId);
    if (!tool || tool.deleted) throw new Error("Listing not found");
    try {
      assertCanEditListing(actor, tool.ownerId);
      const listing = assertListingInput(args);
      await ctx.db.patch("tools", tool._id, listing);
    } catch (error) {
      raise(error);
    }
    return null;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor } = await requireUser(ctx);
    const tool = await ctx.db.get("tools", args.toolId);
    if (!tool || tool.deleted) throw new Error("Listing not found");
    try {
      assertCanDeleteListing(actor, tool.ownerId);
    } catch (error) {
      raise(error);
    }
    await ctx.db.patch("tools", tool._id, { deleted: true });
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .order("desc")
      .take(LIST_LIMIT);
    const now = Date.now();
    for (const loan of loans) {
      if (loan.status !== "pending") continue;
      await ctx.db.patch("loans", loan._id, { status: "cancelled", updatedAt: now });
      await ctx.scheduler.runAfter(0, internal.automation.publishLoanEvent, { loanId: loan._id });
    }
    return null;
  },
});

export const adminListings = query({
  args: {},
  returns: v.array(adminListingValidator),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_deleted", (q) => q.eq("deleted", false))
      .order("desc")
      .take(LIST_LIMIT);
    const cards = [];
    for (const tool of tools) {
      const owner = await ctx.db.get("users", tool.ownerId);
      cards.push({
        id: tool._id,
        name: tool.name,
        category: tool.category,
        ownerName: owner?.displayName ?? "Member",
        trustedLender: owner?.trustedLender ?? false,
      });
    }
    cards.sort((left, right) => left.name.localeCompare(right.name));
    return cards;
  },
});
