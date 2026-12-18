"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { useMember } from "./use-member";
import { ActivityList, Button, errorText, Notice, Pill } from "./ui";

export function RequestsView() {
  const { ready } = useMember();
  const requests = useQuery(api.loans.myRequests, ready ? {} : "skip");
  const cancelMine = useMutation(api.loans.cancelMine);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());

  return (
    <section>
      <h1 className="text-4xl">My requests</h1>
      {error ? (
        <div className="mt-4">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <div className="mt-6 grid gap-4">
        {requests && requests.length === 0 ? <p className="text-sm text-muted">You have not requested a tool yet.</p> : null}
        {requests?.map((loan) => (
          <article key={loan.id} className="rounded-3xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl">{loan.toolName}</h2>
                <p className="mt-1 text-sm text-muted">
                  {loan.category} · {loan.startDate} to {loan.endDate} · lender {loan.lenderName}
                </p>
              </div>
              <Pill tone={loan.overdue ? "clay" : "ink"}>{loan.overdue ? "Overdue" : loan.status}</Pill>
            </div>
            <div className="mt-4">
              <ActivityList events={loan.events} now={now} />
            </div>
            {loan.status === "pending" ? (
              <div className="mt-4">
                <Button
                  tone="quiet"
                  onClick={() => {
                    setError("");
                    cancelMine({ loanId: loan.id }).catch((caught: unknown) => setError(errorText(caught)));
                  }}
                >
                  Cancel request
                </Button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
