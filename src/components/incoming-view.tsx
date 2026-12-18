"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { useMember } from "./use-member";
import { ActivityList, Button, errorText, Notice, Pill } from "./ui";

export function IncomingView() {
  const { ready } = useMember();
  const requests = useQuery(api.loans.incoming, ready ? {} : "skip");
  const decide = useMutation(api.loans.decide);
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  function run(action: Promise<unknown>) {
    setError("");
    action.catch((caught: unknown) => setError(errorText(caught)));
  }

  return (
    <section>
      <h1 className="text-4xl">Incoming requests</h1>
      {error ? (
        <div className="mt-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <div className="mt-6 grid gap-4">
        {requests && requests.length === 0 ? <p className="text-sm text-muted">No one has requested your tools yet.</p> : null}
        {requests?.map((loan) => (
          <article key={loan.id} className="rounded-3xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl">{loan.toolName}</h2>
                <p className="mt-1 text-sm text-muted">
                  {loan.category} · {loan.startDate} to {loan.endDate} · borrower {loan.borrowerName}
                </p>
              </div>
              <Pill tone={loan.overdue ? "clay" : "ink"}>{loan.overdue ? "Overdue" : loan.status}</Pill>
            </div>
            <div className="mt-4">
              <ActivityList events={loan.events} now={now} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {loan.status === "pending" ? (
                <>
                  <Button onClick={() => run(decide({ loanId: loan.id, decision: "approve" }))}>Approve</Button>
                  <Button tone="quiet" onClick={() => run(decide({ loanId: loan.id, decision: "decline" }))}>
                    Decline
                  </Button>
                </>
              ) : null}
              {loan.status === "approved" ? (
                <Button onClick={() => run(markReturned({ loanId: loan.id }))}>Mark returned</Button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
