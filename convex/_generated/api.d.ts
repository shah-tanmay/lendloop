/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";
import type { GenericId as Id } from "convex/values";

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: {
  clock: {
    ensureToday: FunctionReference<"mutation", "public", {}, string>;
  };
  loans: {
    adminAll: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        borrowerName: string;
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        endDate: string;
        events: Array<{
          createdAt: number;
          kind: "request_notification" | "overdue_reminder";
          message: string;
        }>;
        id: Id<"loans">;
        lenderName: string;
        overdue: boolean;
        startDate: string;
        status: "pending" | "approved" | "declined" | "cancelled" | "returned";
        toolName: string;
      }>
    >;
    cancelMine: FunctionReference<
      "mutation",
      "public",
      { loanId: Id<"loans"> },
      null
    >;
    decide: FunctionReference<
      "mutation",
      "public",
      { decision: "approve" | "decline"; loanId: Id<"loans"> },
      null
    >;
    incoming: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        borrowerName: string;
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        endDate: string;
        events: Array<{
          createdAt: number;
          kind: "request_notification" | "overdue_reminder";
          message: string;
        }>;
        id: Id<"loans">;
        lenderName: string;
        overdue: boolean;
        startDate: string;
        status: "pending" | "approved" | "declined" | "cancelled" | "returned";
        toolName: string;
      }>
    >;
    markReturned: FunctionReference<
      "mutation",
      "public",
      { loanId: Id<"loans"> },
      null
    >;
    myRequests: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        borrowerName: string;
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        endDate: string;
        events: Array<{
          createdAt: number;
          kind: "request_notification" | "overdue_reminder";
          message: string;
        }>;
        id: Id<"loans">;
        lenderName: string;
        overdue: boolean;
        startDate: string;
        status: "pending" | "approved" | "declined" | "cancelled" | "returned";
        toolName: string;
      }>
    >;
    requestBorrow: FunctionReference<
      "mutation",
      "public",
      { endDate: string; startDate: string; toolId: Id<"tools"> },
      Id<"loans">
    >;
  };
  tools: {
    adminListings: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        id: Id<"tools">;
        name: string;
        ownerName: string;
        trustedLender: boolean;
      }>
    >;
    create: FunctionReference<
      "mutation",
      "public",
      {
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        condition: "like new" | "good" | "fair";
        description: string;
        name: string;
      },
      Id<"tools">
    >;
    listAvailablePublic: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        name: string;
      }>
    >;
    listBrowse: FunctionReference<
      "query",
      "public",
      {
        category?:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
      },
      Array<{
        availability: "Available" | "On Loan";
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        condition: "like new" | "good" | "fair";
        description: string;
        id: Id<"tools">;
        name: string;
        ownedByMe: boolean;
        ownerName: string;
        trustedLender: boolean;
      }>
    >;
    myListings: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        availability: "Available" | "On Loan";
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        condition: "like new" | "good" | "fair";
        description: string;
        id: Id<"tools">;
        name: string;
      }>
    >;
    remove: FunctionReference<
      "mutation",
      "public",
      { toolId: Id<"tools"> },
      null
    >;
    update: FunctionReference<
      "mutation",
      "public",
      {
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        condition: "like new" | "good" | "fair";
        description: string;
        name: string;
        toolId: Id<"tools">;
      },
      null
    >;
  };
  users: {
    addSamples: FunctionReference<"mutation", "public", {}, number>;
    adminListUsers: FunctionReference<
      "query",
      "public",
      {},
      Array<{
        activeListings: number;
        displayName: string;
        id: Id<"users">;
        role: "admin" | "user";
        trustedLender: boolean;
      }>
    >;
    ensureCurrentUser: FunctionReference<
      "mutation",
      "public",
      {},
      {
        displayName: string;
        id: Id<"users">;
        role: "admin" | "user";
        trustedLender: boolean;
      }
    >;
    me: FunctionReference<
      "query",
      "public",
      {},
      {
        displayName: string;
        id: Id<"users">;
        role: "admin" | "user";
        trustedLender: boolean;
      } | null
    >;
    setTrustedLender: FunctionReference<
      "mutation",
      "public",
      { trusted: boolean; userId: Id<"users"> },
      null
    >;
  };
};

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: {
  automation: {
    publishLoanEvent: FunctionReference<
      "action",
      "internal",
      { loanId: Id<"loans"> },
      null
    >;
    recordEvent: FunctionReference<
      "mutation",
      "internal",
      {
        idempotencyKey: string;
        kind: "request_notification" | "overdue_reminder";
        loanId: string;
        message: string;
      },
      { duplicate: boolean; ok: true }
    >;
  };
  clock: {
    stampTodayInternal: FunctionReference<"mutation", "internal", {}, null>;
  };
  loans: {
    automationView: FunctionReference<
      "query",
      "internal",
      { loanId: Id<"loans"> },
      {
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        endDate: string;
        loanId: string;
        startDate: string;
        status: "pending" | "approved" | "declined" | "cancelled" | "returned";
        toolName: string;
      } | null
    >;
    listOverdue: FunctionReference<
      "query",
      "internal",
      { today: string },
      Array<{
        category:
          | "power tools"
          | "garden"
          | "kitchen"
          | "camping"
          | "automotive"
          | "other";
        daysOverdue: number;
        endDate: string;
        loanId: string;
        toolName: string;
      }>
    >;
  };
};

export declare const components: {};
