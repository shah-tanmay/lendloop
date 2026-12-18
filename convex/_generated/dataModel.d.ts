/* eslint-disable */
/**
 * Generated data model types.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  DocumentByName,
  TableNamesInDataModel,
  SystemTableNames,
  AnyDataModel,
} from "convex/server";
import type { GenericId } from "convex/values";

/**
 * A type describing your Convex data model.
 *
 * This type includes information about what tables you have, the type of
 * documents stored in those tables, and the indexes defined on them.
 *
 * This type is used to parameterize methods like `queryGeneric` and
 * `mutationGeneric` to make them type-safe.
 */

export type DataModel = {
  automationEvents: {
    document: {
      createdAt: number;
      idempotencyKey: string;
      kind: "request_notification" | "overdue_reminder";
      loanId: Id<"loans">;
      message: string;
      _id: Id<"automationEvents">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "createdAt"
      | "idempotencyKey"
      | "kind"
      | "loanId"
      | "message";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_idempotencyKey: ["idempotencyKey", "_creationTime"];
      by_loan: ["loanId", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  calendar: {
    document: {
      day: string;
      key: "today";
      _id: Id<"calendar">;
      _creationTime: number;
    };
    fieldPaths: "_creationTime" | "_id" | "day" | "key";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_key: ["key", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  loans: {
    document: {
      borrowerId: Id<"users">;
      category:
        | "power tools"
        | "garden"
        | "kitchen"
        | "camping"
        | "automotive"
        | "other";
      createdAt: number;
      endDate: string;
      lenderId: Id<"users">;
      startDate: string;
      status: "pending" | "approved" | "declined" | "cancelled" | "returned";
      toolId: Id<"tools">;
      toolName: string;
      updatedAt: number;
      _id: Id<"loans">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "borrowerId"
      | "category"
      | "createdAt"
      | "endDate"
      | "lenderId"
      | "startDate"
      | "status"
      | "toolId"
      | "toolName"
      | "updatedAt";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_borrower: ["borrowerId", "_creationTime"];
      by_lender: ["lenderId", "_creationTime"];
      by_status: ["status", "_creationTime"];
      by_tool: ["toolId", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  tools: {
    document: {
      category:
        | "power tools"
        | "garden"
        | "kitchen"
        | "camping"
        | "automotive"
        | "other";
      condition: "like new" | "good" | "fair";
      deleted: boolean;
      description: string;
      name: string;
      ownerId: Id<"users">;
      _id: Id<"tools">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "category"
      | "condition"
      | "deleted"
      | "description"
      | "name"
      | "ownerId";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_category_and_deleted: ["category", "deleted", "_creationTime"];
      by_deleted: ["deleted", "_creationTime"];
      by_owner: ["ownerId", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
  users: {
    document: {
      clerkId: string;
      displayName: string;
      role: "admin" | "user";
      trustedLender: boolean;
      _id: Id<"users">;
      _creationTime: number;
    };
    fieldPaths:
      | "_creationTime"
      | "_id"
      | "clerkId"
      | "displayName"
      | "role"
      | "trustedLender";
    indexes: {
      by_id: ["_id"];
      by_creation_time: ["_creationTime"];
      by_clerkId: ["clerkId", "_creationTime"];
    };
    searchIndexes: {};
    vectorIndexes: {};
  };
};

/**
 * The names of all of your Convex tables.
 */
export type TableNames = TableNamesInDataModel<DataModel>;

/**
 * The type of a document stored in Convex.
 *
 * @typeParam TableName - A string literal type of the table name (like "users").
 */
export type Doc<TableName extends TableNames> = DocumentByName<
  DataModel,
  TableName
>;

/**
 * An identifier for a document in Convex.
 *
 * Convex documents are uniquely identified by their `Id`, which is accessible
 * on the `_id` field. To learn more, see [Document IDs](https://docs.convex.dev/using/document-ids).
 *
 * Documents can be loaded using `db.get(tableName, id)` in query and mutation functions.
 *
 * IDs are just strings at runtime, but this type can be used to distinguish them from other
 * strings when type checking.
 *
 * @typeParam TableName - A string literal type of the table name (like "users").
 */
export type Id<TableName extends TableNames | SystemTableNames> =
  GenericId<TableName>;
