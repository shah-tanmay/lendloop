import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    LENDLOOP_WEBHOOK_SECRET: v.string(),
    N8N_REQUEST_WEBHOOK_URL: v.string(),
    ADMIN_CLERK_IDS: v.optional(v.string()),
  },
});

export default app;
