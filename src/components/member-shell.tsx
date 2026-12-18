"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useMember } from "./use-member";
import { Notice } from "./ui";

const links = [
  { href: "/browse", label: "Browse" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming" },
];

export function MemberShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, me, error } = useMember();
  const items = me?.role === "admin" ? [...links, { href: "/admin", label: "Admin" }] : links;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-5 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <Link href="/" className="font-display text-2xl">
          LendLoop
        </Link>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted">{me?.displayName}</p>
          <UserButton />
        </div>
      </header>
      <nav className="flex flex-wrap gap-2 py-4">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full px-3 py-1.5 text-sm ${active ? "bg-ink text-card" : "text-muted hover:text-ink"}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      {error ? <Notice>{error}</Notice> : null}
      {ready ? children : <p className="text-sm text-muted">Opening your account…</p>}
    </div>
  );
}
