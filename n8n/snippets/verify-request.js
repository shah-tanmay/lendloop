const item = $input.first().json;
const headers = item.headers && typeof item.headers === "object" ? item.headers : {};

function headerValue(name) {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (String(key).toLowerCase() === target) {
      return Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "");
    }
  }
  return "";
}

let rawBody = typeof item.rawBody === "string" ? item.rawBody : "";
let payload;
if (rawBody) {
  payload = JSON.parse(rawBody);
} else if (item.body && typeof item.body === "object") {
  payload = item.body;
  rawBody = canonicalJson(payload);
} else {
  throw new Error("Missing raw webhook body");
}

const verdict = verifySignedRequest({
  secret: $env.LENDLOOP_WEBHOOK_SECRET,
  timestampHeader: headerValue("x-lendloop-timestamp"),
  signatureHeader: headerValue("x-lendloop-signature"),
  method: "POST",
  path: "/webhook/lendloop/request-notification",
  rawBody,
});
if (!verdict.ok) {
  throw new Error("Rejected webhook");
}

const allowed = ["event", "loanId", "toolName", "category", "status", "startDate", "endDate", "idempotencyKey"];
for (const key of Object.keys(payload)) {
  if (!allowed.includes(key)) throw new Error("Unexpected field");
}

const messages = {
  pending: "Request notification sent",
  approved: "Approval notification sent",
  declined: "Decline notification sent",
  cancelled: "Cancellation notification sent",
  returned: "Return notification sent",
};
const message = messages[payload.status];
if (!message || typeof payload.loanId !== "string" || typeof payload.toolName !== "string") {
  throw new Error("Incomplete payload");
}

const text = `LendLoop ${payload.status}: ${payload.toolName} (${payload.category}) ${payload.startDate} to ${payload.endDate}`;
return [
  {
    json: {
      loanId: payload.loanId,
      status: payload.status,
      message,
      idempotencyKey: payload.idempotencyKey,
      text,
    },
  },
];
