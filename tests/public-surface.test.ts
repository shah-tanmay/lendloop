import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatActivity } from "../src/domain/time";

describe("public surface", () => {
  it("keeps the public Convex query to name and category", () => {
    const source = readFileSync(new URL("../convex/tools.ts", import.meta.url), "utf8");
    const start = source.indexOf("export const listAvailablePublic");
    const end = source.indexOf("export const listBrowse");
    const query = source.slice(start, end);
    expect(query).toContain("toPublicTool");
    expect(query).toContain("returns: v.array(publicToolValidator)");
    for (const forbidden of ["ownerId", "description", "displayName", "clerkId", "email", "trustedLender", "condition"]) {
      expect(query).not.toContain(forbidden);
    }
  });

  it("shows the public page copy without owner fields", () => {
    const source = readFileSync(new URL("../src/components/public-home.tsx", import.meta.url), "utf8");
    expect(source).toContain("LendLoop");
    expect(source).toContain("Borrow what you need. Lend what you don't.");
    expect(source).toContain("Sign in to lend or borrow");
    expect(source).toContain("listAvailablePublic");
    expect(source).not.toContain("ownerName");
    expect(source).not.toContain("clerkId");
  });

  it("formats automation activity the way the loan cards read it", () => {
    expect(formatActivity("Request notification sent", 0, 2 * 60 * 1000)).toBe("Request notification sent 2m ago");
    expect(formatActivity("Overdue reminder sent", 0, 2 * 24 * 60 * 60 * 1000)).toBe(
      "Overdue reminder sent 2 days ago",
    );
  });
});
