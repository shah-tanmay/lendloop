"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { formatActivity } from "@/domain/time";

export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return "Request failed";
  const cleaned = error.message
    .replace(/^\[CONVEX[^\]]*\]\s*/g, "")
    .replace(/\[Request ID:[^\]]*\]\s*/g, "")
    .replace(/Server Error\s*/g, "")
    .replace(/Uncaught Error:\s*/g, "")
    .trim();
  return cleaned || "Request failed";
}

export function Button({
  tone = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "primary" | "quiet" | "danger" }) {
  const tones = {
    primary: "bg-clay text-card hover:bg-[#a84f1d]",
    quiet: "border border-line bg-card hover:bg-[#f6efe4]",
    danger: "border border-[#e4c2b4] bg-card text-[#8c3a22] hover:bg-[#fbece4]",
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
    </label>
  );
}

export function Pill({ children, tone = "ink" }: { children: ReactNode; tone?: "ink" | "pine" | "clay" }) {
  const tones = {
    ink: "bg-[#efe4d4] text-ink",
    pine: "bg-[#e5f2ec] text-pine",
    clay: "bg-[#f8e6da] text-[#8c3a22]",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function ActivityList({
  events,
  now,
}: {
  events: Array<{ message: string; createdAt: number }>;
  now: number;
}) {
  if (events.length === 0) {
    return <p className="text-sm text-muted">No automation activity yet.</p>;
  }
  return (
    <ul className="space-y-1 text-sm text-muted">
      {events.map((event) => (
        <li key={`${event.createdAt}-${event.message}`}>{formatActivity(event.message, event.createdAt, now)}</li>
      ))}
    </ul>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-[#e4c2b4] bg-[#fbece4] px-4 py-3 text-sm text-[#8c3a22]">{children}</p>;
}
