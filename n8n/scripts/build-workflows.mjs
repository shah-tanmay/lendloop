import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lib = readFileSync(join(root, "lib/hmac.mjs"), "utf8").replace(/^export /gm, "").trim();

function snippet(name) {
  return readFileSync(join(root, "snippets", name), "utf8").trim();
}

function withLib(name) {
  return `${lib}\n\n${snippet(name)}\n`;
}

function codeNode(id, name, jsCode, position, mode) {
  return {
    id,
    name,
    type: "n8n-nodes-base.code",
    typeVersion: 2,
    position,
    parameters: {
      language: "javaScript",
      jsCode,
      ...(mode ? { mode } : {}),
    },
  };
}

function httpNode(id, name, position, method) {
  const headers = [
    { name: "X-LendLoop-Timestamp", value: "={{ $json.timestamp }}" },
    { name: "X-LendLoop-Signature", value: "={{ $json.signature }}" },
  ];
  return {
    id,
    name,
    type: "n8n-nodes-base.httpRequest",
    typeVersion: 4.2,
    position,
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 2000,
    parameters: {
      method,
      url: "={{ $json.url }}",
      sendHeaders: true,
      headerParameters: { parameters: headers },
      ...(method === "POST"
        ? {
            sendBody: true,
            contentType: "raw",
            rawContentType: "application/json",
            body: "={{ $json.rawBody }}",
          }
        : {}),
      options: {},
    },
  };
}

function connect(map, from, to) {
  map[from] = { main: [[{ node: to, type: "main", index: 0 }]] };
}

const errorWorkflowId = "lendloop-error-handler";

const requestNodes = [
  {
    id: "webhook-request",
    name: "Request webhook",
    type: "n8n-nodes-base.webhook",
    typeVersion: 2,
    position: [0, 0],
    webhookId: "lendloop-request-notification",
    parameters: {
      httpMethod: "POST",
      path: "lendloop/request-notification",
      responseMode: "lastNode",
      options: { rawBody: true },
    },
  },
  codeNode("verify-request", "Verify request", withLib("verify-request.js"), [280, 0]),
  codeNode("notify-request", "Send or log notification", withLib("notify-and-sign-event.js"), [560, 0]),
  httpNode("write-event", "Write automation event", [840, 0], "POST"),
];

const requestConnections = {};
connect(requestConnections, "Request webhook", "Verify request");
connect(requestConnections, "Verify request", "Send or log notification");
connect(requestConnections, "Send or log notification", "Write automation event");

const overdueNodes = [
  {
    id: "schedule-overdue",
    name: "Daily 08:00 UTC",
    type: "n8n-nodes-base.scheduleTrigger",
    typeVersion: 1.2,
    position: [0, 0],
    parameters: {
      rule: {
        interval: [{ field: "days", daysInterval: 1, triggerAtHour: 8, triggerAtMinute: 0 }],
      },
    },
  },
  codeNode("sign-overdue-get", "Sign overdue request", withLib("sign-overdue-get.js"), [280, 0]),
  httpNode("fetch-overdue", "Fetch overdue loans", [560, 0], "GET"),
  codeNode("split-overdue", "Split overdue loans", snippet("split-overdue.js"), [840, 0]),
  codeNode("remind-overdue", "Send reminder", withLib("remind-and-sign.js"), [1120, 0], "runOnceForEachItem"),
  httpNode("write-reminder", "Write reminder status", [1400, 0], "POST"),
];

const overdueConnections = {};
connect(overdueConnections, "Daily 08:00 UTC", "Sign overdue request");
connect(overdueConnections, "Sign overdue request", "Fetch overdue loans");
connect(overdueConnections, "Fetch overdue loans", "Split overdue loans");
connect(overdueConnections, "Split overdue loans", "Send reminder");
connect(overdueConnections, "Send reminder", "Write reminder status");

const errorNodes = [
  {
    id: "error-trigger",
    name: "Error trigger",
    type: "n8n-nodes-base.errorTrigger",
    typeVersion: 1,
    position: [0, 0],
    parameters: {},
  },
  codeNode("report-error", "Log or alert failure", snippet("report-error.js"), [280, 0]),
];

const errorConnections = {};
connect(errorConnections, "Error trigger", "Log or alert failure");

function workflow({ id, name, nodes, connections, errorWorkflow }) {
  return {
    id,
    name,
    active: false,
    nodes,
    connections,
    settings: {
      executionOrder: "v1",
      timezone: "UTC",
      ...(errorWorkflow ? { errorWorkflow } : {}),
    },
    staticData: null,
    pinData: {},
    meta: { templateCredsSetupCompleted: true },
  };
}

const files = {
  "request-notification.json": workflow({
    id: "lendloop-request-notification",
    name: "LendLoop request notification",
    nodes: requestNodes,
    connections: requestConnections,
    errorWorkflow: errorWorkflowId,
  }),
  "overdue-reminders.json": workflow({
    id: "lendloop-overdue-reminders",
    name: "LendLoop overdue reminders",
    nodes: overdueNodes,
    connections: overdueConnections,
    errorWorkflow: errorWorkflowId,
  }),
  "error-handler.json": workflow({
    id: errorWorkflowId,
    name: "LendLoop error handler",
    nodes: errorNodes,
    connections: errorConnections,
  }),
};

mkdirSync(join(root, "workflows"), { recursive: true });
for (const [name, value] of Object.entries(files)) {
  writeFileSync(join(root, "workflows", name), `${JSON.stringify(value, null, 2)}\n`);
}
