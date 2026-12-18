const item = $input.first().json;
const notifyUrl = $env.LENDLOOP_NOTIFY_WEBHOOK_URL || "";
if (notifyUrl) {
  const response = await fetch(notifyUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: item.text, content: item.text }),
  });
  if (!response.ok) throw new Error(`Notification failed with HTTP ${response.status}`);
} else {
  console.log(`LendLoop notification: ${item.text}`);
}

const body = {
  loanId: item.loanId,
  kind: "request_notification",
  message: item.message,
  idempotencyKey: item.idempotencyKey,
};
const rawBody = canonicalJson(body);
const timestamp = String(Math.floor(Date.now() / 1000));
const path = "/api/n8n/automation-event";
const signature = signRequest({
  secret: $env.LENDLOOP_WEBHOOK_SECRET,
  timestamp,
  method: "POST",
  path,
  rawBody,
});
const site = String($env.CONVEX_SITE_URL || "").replace(/\/$/, "");
if (!site) throw new Error("CONVEX_SITE_URL is not set");
return [{ json: { rawBody, timestamp, signature, url: `${site}${path}` } }];
