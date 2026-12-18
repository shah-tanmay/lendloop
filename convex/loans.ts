import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  assertCanCancelRequest,
  assertCanDecideLoan,
  assertCanMarkReturned,
  assertCanRequestBorrow,
} from "../src/domain/rbac";
import {
  assertDateRange,
  assertNoApprovedOverlap,
  assertNoCreateOverlap,
  assertStatusTransition,
  isOverdueLoan,
  overdueDays,
  type LoanSpan,
} from "../src/domain/lending";
import { isIsoDate } from "../src/domain/time";
import { requireAdmin, requireUser } from "./authz";
import { readToday } from "./clock";
import { raise } from "./raise";
import { internalQuery, mutation, query } from "./_generated/server";
import { categoryValidator, loanCardValidator, loanStatusValidator, overdueLoanValidator } from "./validators";

type ReadCtx = QueryCtx | MutationCtx;

function toSpan(loan: Doc<"loans">): LoanSpan {
  return { id: loan._id, startDate: loan.startDate, endDate: loan.endDate, status: loan.status };
}

async function recentEvents(ctx: ReadCtx, loanId: Id<"loans">) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .take(8);
  return events
    .sort((left, right) => right.createdAt - left.createdAt)
    .map((event) => ({ kind: event.kind, message: event.message, createdAt: event.createdAt }));
}

async function namesFor(ctx: ReadCtx, loans: Doc<"loans">[]) {
  const cache = new Map<Id<"users">, string>();
  async function nameOf(userId: Id<"users">) {
    const cached = cache.get(userId);
    if (cached) return cached;
    const user = await ctx.db.get("users", userId);
    const name = user?.displayName ?? "Member";
    cache.set(userId, name);
    return name;
  }
  const today = (await readToday(ctx)) ?? "";
  const cards = [];
  for (const loan of loans) {
    cards.push({
      id: loan._id,
      toolName: loan.toolName,
      category: loan.category,
      startDate: loan.startDate,
      endDate: loan.endDate,
      status: loan.status,
      borrowerName: await nameOf(loan.borrowerId),
      lenderName: await nameOf(loan.lenderId),
      overdue: isOverdueLoan(loan, today),
      events: await recentEvents(ctx, loan._id),
    });
  }
  return cards.sort((left, right) => right.startDate.localeCompare(left.startDate));
}

async function schedulePublish(ctx: MutationCtx, loanId: Id<"loans">) {
  await ctx.scheduler.runAfter(0, internal.automation.publishLoanEvent, { loanId });
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  returns: v.id("loans"),
  handler: async (ctx, args) => {
    const { actor, user } = await requireUser(ctx);
    const tool = await ctx.db.get("tools", args.toolId);
    if (!tool || tool.deleted) throw new Error("Listing not found");
    const existing = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .order("desc")
      .take(101);
    if (existing.length === 101) throw new Error("Too many loans on this tool to check safely");
    try {
      assertCanRequestBorrow(actor, tool.ownerId);
      assertDateRange(args.startDate, args.endDate);
      assertNoCreateOverlap(existing.map(toSpan), args.startDate, args.endDate);
    } catch (error) {
      raise(error);
    }
    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: user._id,
      lenderId: tool.ownerId,
      toolName: tool.name,
      category: tool.category,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    await schedulePublish(ctx, loanId);
    return loanId;
  },
});

export const cancelMine = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor } = await requireUser(ctx);
    const loan = await ctx.db.get("loans", args.loanId);
    if (!loan) throw new Error("Request not found");
    try {
      assertCanCancelRequest(actor, loan.borrowerId, loan.status);
      assertStatusTransition("cancel", loan.status);
    } catch (error) {
      raise(error);
    }
    await ctx.db.patch("loans", loan._id, { status: "cancelled", updatedAt: Date.now() });
    await schedulePublish(ctx, loan._id);
    return null;
  },
});

export const decide = mutation({
  args: {
    loanId: v.id("loans"),
    decision: v.union(v.literal("approve"), v.literal("decline")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor } = await requireUser(ctx);
    const loan = await ctx.db.get("loans", args.loanId);
    if (!loan) throw new Error("Request not found");
    const tool = await ctx.db.get("tools", loan.toolId);
    if (!tool || tool.deleted) throw new Error("Listing not found");
    try {
      assertCanDecideLoan(actor, loan.lenderId);
      const status = assertStatusTransition(args.decision, loan.status);
      if (status === "approved") {
        const existing = await ctx.db
          .query("loans")
          .withIndex("by_tool", (q) => q.eq("toolId", loan.toolId))
          .order("desc")
          .take(101);
        if (existing.length === 101) throw new Error("Too many loans on this tool to check safely");
        assertNoApprovedOverlap(existing.map(toSpan), loan.startDate, loan.endDate, loan._id);
      }
      await ctx.db.patch("loans", loan._id, { status, updatedAt: Date.now() });
    } catch (error) {
      raise(error);
    }
    await schedulePublish(ctx, loan._id);
    return null;
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { actor } = await requireUser(ctx);
    const loan = await ctx.db.get("loans", args.loanId);
    if (!loan) throw new Error("Loan not found");
    try {
      assertCanMarkReturned(actor, loan.lenderId, loan.status);
      assertStatusTransition("return", loan.status);
    } catch (error) {
      raise(error);
    }
    await ctx.db.patch("loans", loan._id, { status: "returned", updatedAt: Date.now() });
    await schedulePublish(ctx, loan._id);
    return null;
  },
});

export const myRequests = query({
  args: {},
  returns: v.array(loanCardValidator),
  handler: async (ctx) => {
    const { user } = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(100);
    return await namesFor(ctx, loans);
  },
});

export const incoming = query({
  args: {},
  returns: v.array(loanCardValidator),
  handler: async (ctx) => {
    const { user } = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .take(100);
    return await namesFor(ctx, loans);
  },
});

export const adminAll = query({
  args: {},
  returns: v.array(loanCardValidator),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").order("desc").take(100);
    return await namesFor(ctx, loans);
  },
});

export const automationView = internalQuery({
  args: { loanId: v.id("loans") },
  returns: v.union(
    v.object({
      loanId: v.string(),
      toolName: v.string(),
      category: categoryValidator,
      status: loanStatusValidator,
      startDate: v.string(),
      endDate: v.string(),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const loan = await ctx.db.get("loans", args.loanId);
    if (!loan) return null;
    return {
      loanId: loan._id,
      toolName: loan.toolName,
      category: loan.category,
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
    };
  },
});

export const listOverdue = internalQuery({
  args: { today: v.string() },
  returns: v.array(overdueLoanValidator),
  handler: async (ctx, args) => {
    if (!isIsoDate(args.today)) throw new Error("Invalid day");
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .order("desc")
      .take(100);
    return loans
      .filter((loan) => isOverdueLoan(loan, args.today))
      .map((loan) => ({
        loanId: loan._id,
        toolName: loan.toolName,
        category: loan.category,
        endDate: loan.endDate,
        daysOverdue: overdueDays(loan.endDate, args.today),
      }));
  },
});
