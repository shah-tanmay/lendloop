import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type WorkflowNode = {
  name: string;
  type: string;
  parameters: { jsCode?: string; path?: string; httpMethod?: string };
  retryOnFail?: boolean;
  maxTries?: number;
  waitBetweenTries?: number;
};

type Workflow = {
  id: string;
  settings: { errorWorkflow?: string };
  nodes: WorkflowNode[];
};

const root = new URL("../n8n/", import.meta.url);

function load(name: string): Workflow {
  return JSON.parse(readFileSync(new URL(`workflows/${name}`, root), "utf8")) as Workflow;
}

function codes(workflow: Workflow): string[] {
  return workflow.nodes.flatMap((node) => (node.parameters.jsCode ? [node.parameters.jsCode] : []));
}

describe("n8n workflows", () => {
  const lib = readFileSync(new URL("lib/hmac.mjs", root), "utf8").replace(/^export /gm, "").trim();
  const request = load("request-notification.json");
  const overdue = load("overdue-reminders.json");
  const errors = load("error-handler.json");

  it("inlines the shared HMAC library into every signing node", () => {
    for (const workflow of [request, overdue]) {
      const signing = codes(workflow).filter((code) => /signRequest\(|verifySignedRequest\(/.test(code));
      expect(signing.length).toBeGreaterThan(0);
      for (const code of signing) {
        expect(code).toContain(lib);
        expect(code).not.toMatch(/secret:\s*["'][^"']+["']/);
      }
    }
  });

  it("wires retries, the error workflow, and idempotent reminder keys", () => {
    expect(request.settings.errorWorkflow).toBe("lendloop-error-handler");
    expect(overdue.settings.errorWorkflow).toBe("lendloop-error-handler");
    expect(errors.id).toBe("lendloop-error-handler");
    expect(errors.nodes.some((node) => node.type === "n8n-nodes-base.errorTrigger")).toBe(true);

    const webhook = request.nodes.find((node) => node.type === "n8n-nodes-base.webhook");
    expect(webhook?.parameters.path).toBe("lendloop/request-notification");
    expect(webhook?.parameters.httpMethod).toBe("POST");

    for (const workflow of [request, overdue]) {
      const httpNodes = workflow.nodes.filter((node) => node.type === "n8n-nodes-base.httpRequest");
      expect(httpNodes.length).toBeGreaterThan(0);
      for (const node of httpNodes) {
        expect(node.retryOnFail).toBe(true);
        expect(node.maxTries).toBe(3);
        expect(node.waitBetweenTries).toBe(2000);
      }
    }

    const reminder = codes(overdue).join("\n");
    expect(reminder).toContain("overdue:${loan.loanId}:${loan.day}");
    expect(reminder).toContain("/api/n8n/overdue-loans");
    expect(reminder).toContain("/api/n8n/reminder-status");
    expect(codes(request).join("\n")).toContain("/api/n8n/automation-event");
  });

  it("keeps secrets out of the compose file and the exported JSON", () => {
    const compose = readFileSync(new URL("../docker-compose.yml", import.meta.url), "utf8");
    const exported = [request, overdue, errors].map((workflow) => JSON.stringify(workflow)).join("\n");
    for (const source of [compose, exported]) {
      expect(source).not.toMatch(/sk_(test|live)_|pk_(test|live)_|whsec_|BEGIN PRIVATE KEY/);
    }
    expect(compose).toContain("${LENDLOOP_WEBHOOK_SECRET}");
    expect(compose).toContain("${N8N_RUNNERS_AUTH_TOKEN}");
    expect(compose).not.toContain("depends_on:\n      - runners");
    expect(exported).toContain("$env.LENDLOOP_WEBHOOK_SECRET");
  });
});
