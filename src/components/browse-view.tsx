"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { CATEGORIES, type Category } from "@/domain/constants";
import { useMember } from "./use-member";
import { Button, errorText, Field, Notice, Pill } from "./ui";

export function BrowseView() {
  const { ready } = useMember();
  const [category, setCategory] = useState<Category | "">("");
  const tools = useQuery(api.tools.listBrowse, ready ? { category: category || undefined } : "skip");

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Browse</h1>
          <p className="mt-2 text-sm text-muted">Available means no approved loan covers today.</p>
        </div>
        <Field label="Category">
          <select value={category} onChange={(event) => setCategory(event.target.value as Category | "")}>
            <option value="">All categories</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-6 grid gap-4">
        {tools === undefined ? <p className="text-sm text-muted">Loading tools…</p> : null}
        {tools && tools.length === 0 ? <p className="text-sm text-muted">No tools in this category.</p> : null}
        {tools?.map((tool) => (
          <article key={tool.id} className="rounded-3xl border border-line bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl">{tool.name}</h2>
                <p className="mt-1 text-sm text-muted">
                  {tool.category} · {tool.condition}
                  {tool.trustedLender ? " · Trusted Lender" : ""}
                </p>
              </div>
              <Pill tone={tool.availability === "Available" ? "pine" : "clay"}>{tool.availability}</Pill>
            </div>
            <p className="mt-3 max-w-2xl">{tool.description}</p>
            <p className="mt-3 text-sm text-muted">{tool.ownedByMe ? "Your listing" : `Listed by ${tool.ownerName}`}</p>
            {tool.ownedByMe ? null : <BorrowForm toolId={tool.id} />}
          </article>
        ))}
      </div>
    </section>
  );
}

function BorrowForm({ toolId }: { toolId: string }) {
  const requestBorrow = useMutation(api.loans.requestBorrow);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        requestBorrow({ toolId: toolId as never, startDate, endDate })
          .then(() => {
            setStartDate("");
            setEndDate("");
          })
          .catch((caught: unknown) => setError(errorText(caught)))
          .finally(() => setPending(false));
      }}
    >
      <Field label="Start">
        <input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
      </Field>
      <Field label="End">
        <input required type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
      </Field>
      <div className="self-end">
        <Button type="submit" disabled={pending}>
          Request to borrow
        </Button>
      </div>
      {error ? (
        <div className="sm:col-span-3">
          <Notice>{error}</Notice>
        </div>
      ) : null}
    </form>
  );
}
