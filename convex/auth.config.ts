import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

const domain = env.CLERK_JWT_ISSUER_DOMAIN;
if (!domain) {
  throw new Error("Set CLERK_JWT_ISSUER_DOMAIN to your Clerk Frontend API URL");
}

export default {
  providers: [
    {
      domain,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
