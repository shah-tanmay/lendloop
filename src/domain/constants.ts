export const CATEGORIES = [
  "power tools",
  "garden",
  "kitchen",
  "camping",
  "automotive",
  "other",
] as const;

export const CONDITIONS = ["like new", "good", "fair"] as const;

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "cancelled",
  "returned",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Condition = (typeof CONDITIONS)[number];
export type LoanStatus = (typeof LOAN_STATUSES)[number];
export type Availability = "Available" | "On Loan";

export const CREATE_BLOCKING_STATUSES = ["pending", "approved"] as const satisfies readonly LoanStatus[];
export const APPROVED_BLOCKING_STATUSES = ["approved"] as const satisfies readonly LoanStatus[];

export const REQUEST_WEBHOOK_PATH = "/webhook/lendloop/request-notification";
export const OVERDUE_LOANS_PATH = "/api/n8n/overdue-loans";
export const REMINDER_STATUS_PATH = "/api/n8n/reminder-status";
export const AUTOMATION_EVENT_PATH = "/api/n8n/automation-event";

export const OVERDUE_REMINDER_MESSAGE = "Overdue reminder sent";

export const REQUEST_NOTIFICATION_MESSAGES = [
  "Request notification sent",
  "Approval notification sent",
  "Decline notification sent",
  "Cancellation notification sent",
  "Return notification sent",
] as const;

export function requestNotificationMessage(status: LoanStatus): string {
  switch (status) {
    case "pending":
      return "Request notification sent";
    case "approved":
      return "Approval notification sent";
    case "declined":
      return "Decline notification sent";
    case "cancelled":
      return "Cancellation notification sent";
    case "returned":
      return "Return notification sent";
  }
}
