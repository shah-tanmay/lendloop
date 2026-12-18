import {
  APPROVED_BLOCKING_STATUSES,
  CATEGORIES,
  CONDITIONS,
  CREATE_BLOCKING_STATUSES,
  OVERDUE_REMINDER_MESSAGE,
  REQUEST_NOTIFICATION_MESSAGES,
  type Availability,
  type Category,
  type Condition,
  type LoanStatus,
} from "./constants";
import { DomainError } from "./errors";
import { daysPast, isIsoDate } from "./time";

export type LoanSpan = {
  id: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
};

export type ListingInput = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const categorySet = new Set<string>(CATEGORIES);
const conditionSet = new Set<string>(CONDITIONS);

export function assertListingInput(input: {
  name: string;
  category: string;
  condition: string;
  description: string;
}): ListingInput {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new DomainError("Name must be 2–80 characters");
  }
  if (!categorySet.has(input.category)) throw new DomainError("Unknown category");
  if (!conditionSet.has(input.condition)) throw new DomainError("Unknown condition");
  if (description.length < 1 || description.length > 280) {
    throw new DomainError("Description must be 1–280 characters");
  }
  return {
    name,
    category: input.category as Category,
    condition: input.condition as Condition,
    description,
  };
}

export function toPublicTool<T extends { name: string; category: Category }>(tool: T): { name: string; category: Category } {
  return { name: tool.name, category: tool.category };
}

export function assertDateRange(startDate: string, endDate: string): void {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw new DomainError("Dates must be YYYY-MM-DD");
  }
  if (endDate < startDate) throw new DomainError("endDate must be on or after startDate");
}

export function rangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA <= endB && startB <= endA;
}

export function conflictingLoan(
  loans: readonly LoanSpan[],
  startDate: string,
  endDate: string,
  statuses: readonly LoanStatus[],
  ignoreId?: string,
): LoanSpan | null {
  const blocking = new Set<LoanStatus>(statuses);
  for (const loan of loans) {
    if (ignoreId && loan.id === ignoreId) continue;
    if (!blocking.has(loan.status)) continue;
    if (rangesOverlap(loan.startDate, loan.endDate, startDate, endDate)) return loan;
  }
  return null;
}

export function assertNoCreateOverlap(loans: readonly LoanSpan[], startDate: string, endDate: string): void {
  if (conflictingLoan(loans, startDate, endDate, CREATE_BLOCKING_STATUSES)) {
    throw new DomainError("Those dates overlap a pending or approved loan");
  }
}

export function assertNoApprovedOverlap(
  loans: readonly LoanSpan[],
  startDate: string,
  endDate: string,
  ignoreId?: string,
): void {
  if (conflictingLoan(loans, startDate, endDate, APPROVED_BLOCKING_STATUSES, ignoreId)) {
    throw new DomainError("Those dates overlap an approved loan");
  }
}

export function availabilityFor(loans: readonly LoanSpan[], today: string): Availability {
  const onLoan = loans.some(
    (loan) => loan.status === "approved" && loan.startDate <= today && today <= loan.endDate,
  );
  return onLoan ? "On Loan" : "Available";
}

export function isOverdueLoan(loan: { status: LoanStatus; endDate: string }, today: string): boolean {
  return loan.status === "approved" && loan.endDate < today;
}

export function overdueDays(endDate: string, today: string): number {
  return daysPast(endDate, today);
}

export function assertAutomationMessage(
  kind: "request_notification" | "overdue_reminder",
  message: string,
): string {
  const trimmed = message.trim();
  if (kind === "overdue_reminder" && trimmed === OVERDUE_REMINDER_MESSAGE) return trimmed;
  if (
    kind === "request_notification" &&
    (REQUEST_NOTIFICATION_MESSAGES as readonly string[]).includes(trimmed)
  ) {
    return trimmed;
  }
  throw new DomainError("Unsupported automation message");
}

export function assertStatusTransition(
  action: "approve" | "decline" | "cancel" | "return",
  status: LoanStatus,
): LoanStatus {
  if (action === "approve" && status === "pending") return "approved";
  if (action === "decline" && status === "pending") return "declined";
  if (action === "cancel" && status === "pending") return "cancelled";
  if (action === "return" && status === "approved") return "returned";
  throw new DomainError("That loan cannot change in this way");
}
