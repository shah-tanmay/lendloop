const path = "/api/n8n/overdue-loans";
const rawBody = "";
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = signRequest({
  secret: $env.LENDLOOP_WEBHOOK_SECRET,
  timestamp,
  method: "GET",
  path,
  rawBody,
});
const site = String($env.CONVEX_SITE_URL || "").replace(/\/$/, "");
if (!site) throw new Error("CONVEX_SITE_URL is not set");
return [{ json: { url: `${site}${path}`, timestamp, signature } }];
