"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { useMember } from "./use-member";
import { ActivityList, Button, errorText, Notice, Pill } from "./ui";

export function AdminView() {
  const { ready, me } = useMember();
  const isAdmin = me?.role === "admin";
  const users = useQuery(api.users.adminListUsers, ready && isAdmin ? {} : "skip");
  const listings = useQuery(api.tools.adminListings, ready && isAdmin ? {} : "skip");
  const loans = useQuery(api.loans.adminAll, ready && isAdmin ? {} : "skip");
  const setTrusted = useMutation(api.users.setTrustedLender);
  const remove = useMutation(api.tools.remove);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  if (ready && !isAdmin) {
    return <Notice>This panel is limited to admins. Convex rejects these queries for everyone else.</Notice>;
  }

  return (
    <section className="grid gap-8">
      <h1 className="text-4xl">Admin</h1>
      {error ? <Notice>{error}</Notice> : null}
      <div>
        <h2 className="text-2xl">Lenders</h2>
        <div className="mt-3 grid gap-3">
          {users?.map((user) => (
            <article key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-card p-4">
              <div>
                <p className="font-medium">{user.displayName}</p>
                <p className="text-sm text-muted">
                  {user.role} · {user.activeListings} active listings
                </p>
              </div>
              <Button
                tone={user.trustedLender ? "quiet" : "primary"}
                onClick={() => {
                  setError("");
                  setTrusted({ userId: user.id, trusted: !user.trustedLender }).catch((caught: unknown) =>
                    setError(errorText(caught)),
                  );
                }}
              >
                {user.trustedLender ? "Unmark trusted lender" : "Mark trusted lender"}
              </Button>
            </article>
          ))}
        </div>
      </div>
      <div>
        <h2 className="text-2xl">Listings</h2>
        <div className="mt-3 grid gap-3">
          {listings?.map((tool) => (
            <article key={tool.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-card p-4">
              <div>
                <p className="font-medium">{tool.name}</p>
                <p className="text-sm text-muted">
                  {tool.category} · {tool.ownerName}
                  {tool.trustedLender ? " · Trusted Lender" : ""}
                </p>
              </div>
              <Button
                tone="danger"
                onClick={() => {
                  setError("");
                  remove({ toolId: tool.id }).catch((caught: unknown) => setError(errorText(caught)));
                }}
              >
                Remove listing
              </Button>
            </article>
          ))}
        </div>
      </div>
      <div>
        <h2 className="text-2xl">All loans</h2>
        <div className="mt-3 grid gap-3">
          {loans?.map((loan) => (
            <article key={loan.id} className="rounded-3xl border border-line bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{loan.toolName}</p>
                  <p className="text-sm text-muted">
                    {loan.startDate} to {loan.endDate} · {loan.borrowerName} from {loan.lenderName}
                  </p>
                </div>
                <Pill tone={loan.overdue ? "clay" : "ink"}>{loan.overdue ? "Overdue" : loan.status}</Pill>
              </div>
              <div className="mt-3">
                <ActivityList events={loan.events} now={now} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
