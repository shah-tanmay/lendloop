export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function daysPast(endDate: string, today: string): number {
  const elapsed = Date.parse(`${today}T00:00:00.000Z`) - Date.parse(`${endDate}T00:00:00.000Z`);
  return Math.round(elapsed / 86_400_000);
}

export function formatRelative(fromMs: number, nowMs: number): string {
  const minutes = Math.round(Math.max(0, nowMs - fromMs) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function formatActivity(message: string, createdAt: number, nowMs: number): string {
  return `${message} ${formatRelative(createdAt, nowMs)}`;
}
