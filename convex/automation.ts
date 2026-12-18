import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction, internalMutation } from "./_generated/server";
import { REQUEST_WEBHOOK_PATH } from "../src/domain/constants";
import { deliverSignedJson } from "../src/domain/delivery";
import { notifyIdempotencyKey } from "../src/domain/idempotency";
import { assertAutomationMessage } from "../src/domain/lending";
import { normalizeSignedPath } from "../src/domain/hmac";
import { decideIdempotentWrite } from "../src/domain/idempotency";
import { raise } from "./raise";
import { idempotentWriteValidator } from "./validators";

export const recordEvent = internalMutation({
  args: {
    loanId: v.string(),
    kind: v.union(v.literal("request_notification"), v.literal("overdue_reminder")),
    message: v.string(),
    idempotencyKey: v.string(),
  },
  returns: idempotentWriteValidator,
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_idempotencyKey", (q) => q.eq("idempotencyKey", args.idempotencyKey.trim()))
      .unique();
    try {
      const decision = decideIdempotentWrite(existing, args.idempotencyKey);
      if (decision.duplicate) return { ok: true as const, duplicate: true };
      assertAutomationMessage(args.kind, args.message);
      const loanId = ctx.db.normalizeId("loans", args.loanId);
      const loan = loanId ? await ctx.db.get("loans", loanId) : null;
      if (!loanId || !loan) throw new Error("Unknown loan");
      await ctx.db.insert("automationEvents", {
        loanId,
        kind: args.kind,
        message: args.message.trim(),
        idempotencyKey: decision.key,
        createdAt: Date.now(),
      });
      return { ok: true as const, duplicate: false };
    } catch (error) {
      raise(error);
    }
  },
});

export const publishLoanEvent = internalAction({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const loan = await ctx.runQuery(internal.loans.automationView, { loanId: args.loanId });
    if (!loan) return null;
    const secret = env.LENDLOOP_WEBHOOK_SECRET;
    const webhookUrl = env.N8N_REQUEST_WEBHOOK_URL;
    if (!secret || !webhookUrl) {
      throw new Error("n8n webhook is not configured");
    }
    const path = normalizeSignedPath(new URL(webhookUrl).pathname);
    if (path !== REQUEST_WEBHOOK_PATH) {
      throw new Error(`N8N_REQUEST_WEBHOOK_URL must use ${REQUEST_WEBHOOK_PATH}`);
    }
    await deliverSignedJson({
      url: webhookUrl,
      secret,
      method: "POST",
      path,
      body: {
        event: "loan.status_changed",
        loanId: loan.loanId,
        toolName: loan.toolName,
        category: loan.category,
        status: loan.status,
        startDate: loan.startDate,
        endDate: loan.endDate,
        idempotencyKey: notifyIdempotencyKey(loan.loanId, loan.status),
      },
    });
    return null;
  },
});
