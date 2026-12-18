import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction, type ActionCtx } from "./_generated/server";
import { AUTOMATION_EVENT_PATH, OVERDUE_LOANS_PATH, REMINDER_STATUS_PATH } from "../src/domain/constants";
import { verifySignedRequest } from "../src/domain/hmac";
import { todayUtc } from "../src/domain/time";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function verify(request: Request, rawBody: string, method: "GET" | "POST", path: string): boolean {
  const result = verifySignedRequest({
    secret: env.LENDLOOP_WEBHOOK_SECRET ?? "",
    timestampHeader: request.headers.get("x-lendloop-timestamp"),
    signatureHeader: request.headers.get("x-lendloop-signature"),
    method,
    path,
    rawBody,
  });
  if (!result.ok) {
    console.error(`Rejected n8n ${method} ${path}: ${result.reason}`);
    return false;
  }
  return true;
}

const http = httpRouter();

http.route({
  path: OVERDUE_LOANS_PATH,
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    if (!verify(request, rawBody, "GET", OVERDUE_LOANS_PATH)) return unauthorized();
    const loans = await ctx.runQuery(internal.loans.listOverdue, { today: todayUtc() });
    return json({ loans }, 200);
  }),
});

http.route({
  path: REMINDER_STATUS_PATH,
  method: "POST",
  handler: httpAction(async (ctx, request) => writeBack(ctx, request, REMINDER_STATUS_PATH)),
});

http.route({
  path: AUTOMATION_EVENT_PATH,
  method: "POST",
  handler: httpAction(async (ctx, request) => writeBack(ctx, request, AUTOMATION_EVENT_PATH)),
});

async function writeBack(ctx: ActionCtx, request: Request, path: string): Promise<Response> {
  const rawBody = await request.text();
  if (!verify(request, rawBody, "POST", path)) return unauthorized();
  let payload: { loanId?: unknown; kind?: unknown; message?: unknown; idempotencyKey?: unknown };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return json({ error: "bad request" }, 400);
  }
  if (
    typeof payload.loanId !== "string" ||
    (payload.kind !== "request_notification" && payload.kind !== "overdue_reminder") ||
    typeof payload.message !== "string" ||
    typeof payload.idempotencyKey !== "string"
  ) {
    return json({ error: "bad request" }, 400);
  }
  try {
    const result = await ctx.runMutation(internal.automation.recordEvent, {
      loanId: payload.loanId,
      kind: payload.kind,
      message: payload.message,
      idempotencyKey: payload.idempotencyKey,
    });
    return json(result, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/Unknown loan|Invalid idempotency|Unsupported automation|Invalid overdue/.test(message)) {
      return json({ error: "bad request" }, 400);
    }
    throw error;
  }
}

export default http;
