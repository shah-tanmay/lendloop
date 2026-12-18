const loan = $input.item.json;
const text = `Overdue reminder: ${loan.toolName} (${loan.category}) was due ${loan.endDate} (${loan.daysOverdue} days)`;
const notifyUrl = $env.LENDLOOP_NOTIFY_WEBHOOK_URL || "";
if (notifyUrl) {
  const response = await fetch(notifyUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, content: text }),
  });
  if (!response.ok) throw new Error(`Reminder notification failed with HTTP ${response.status}`);
} else {
  console.log(`LendLoop notification: ${text}`);
}

const idempotencyKey = `overdue:${loan.loanId}:${loan.day}`;
const body = {
  loanId: loan.loanId,
  kind: "overdue_reminder",
  message: "Overdue reminder sent",
  idempotencyKey,
};
const rawBody = canonicalJson(body);
const timestamp = String(Math.floor(Date.now() / 1000));
const path = "/api/n8n/reminder-status";
const signature = signRequest({
  secret: $env.LENDLOOP_WEBHOOK_SECRET,
  timestamp,
  method: "POST",
  path,
  rawBody,
});
const site = String($env.CONVEX_SITE_URL || "").replace(/\/$/, "");
if (!site) throw new Error("CONVEX_SITE_URL is not set");
return { json: { rawBody, timestamp, signature, url: `${site}${path}` } };
