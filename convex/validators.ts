import { v } from "convex/values";

export const categoryValidator = v.union(
  v.literal("power tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("other"),
);

export const conditionValidator = v.union(v.literal("like new"), v.literal("good"), v.literal("fair"));

export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

export const roleValidator = v.union(v.literal("admin"), v.literal("user"));

export const publicToolValidator = v.object({
  name: v.string(),
  category: categoryValidator,
});

export const automationEventValidator = v.object({
  kind: v.union(v.literal("request_notification"), v.literal("overdue_reminder")),
  message: v.string(),
  createdAt: v.number(),
});

export const userSummaryValidator = v.object({
  id: v.id("users"),
  role: roleValidator,
  trustedLender: v.boolean(),
  displayName: v.string(),
});

export const browseToolValidator = v.object({
  id: v.id("tools"),
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
  availability: v.union(v.literal("Available"), v.literal("On Loan")),
  trustedLender: v.boolean(),
  ownerName: v.string(),
  ownedByMe: v.boolean(),
});

export const ownedToolValidator = v.object({
  id: v.id("tools"),
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
  availability: v.union(v.literal("Available"), v.literal("On Loan")),
});

export const loanCardValidator = v.object({
  id: v.id("loans"),
  toolName: v.string(),
  category: categoryValidator,
  startDate: v.string(),
  endDate: v.string(),
  status: loanStatusValidator,
  borrowerName: v.string(),
  lenderName: v.string(),
  overdue: v.boolean(),
  events: v.array(automationEventValidator),
});

export const adminUserValidator = v.object({
  id: v.id("users"),
  displayName: v.string(),
  role: roleValidator,
  trustedLender: v.boolean(),
  activeListings: v.number(),
});

export const adminListingValidator = v.object({
  id: v.id("tools"),
  name: v.string(),
  category: categoryValidator,
  ownerName: v.string(),
  trustedLender: v.boolean(),
});

export const overdueLoanValidator = v.object({
  loanId: v.string(),
  toolName: v.string(),
  category: categoryValidator,
  endDate: v.string(),
  daysOverdue: v.number(),
});

export const idempotentWriteValidator = v.object({
  ok: v.literal(true),
  duplicate: v.boolean(),
});
