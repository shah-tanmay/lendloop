"use client";

import { useMutation, useQuery } from "convex/react";
import { useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/domain/constants";
import { useMember } from "./use-member";
import { Button, errorText, Field, Notice, Pill } from "./ui";

type Draft = {
  toolId?: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const emptyDraft: Draft = { name: "", category: "other", condition: "good", description: "" };

export function ListingsView() {
  const { ready } = useMember();
  const tools = useQuery(api.tools.myListings, ready ? {} : "skip");
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  const remove = useMutation(api.tools.remove);
  const addSamples = useMutation(api.users.addSamples);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const payload = {
      name: draft.name,
      category: draft.category,
      condition: draft.condition,
      description: draft.description,
    };
    const action = draft.toolId ? update({ toolId: draft.toolId as never, ...payload }) : create(payload);
    action
      .then(() => setDraft(emptyDraft))
      .catch((caught: unknown) => setError(errorText(caught)))
      .finally(() => setPending(false));
  }

  return (
    <section>
      <h1 className="text-4xl">My listings</h1>
      <form className="mt-6 grid gap-3 rounded-3xl border border-line bg-card p-5" onSubmit={save}>
        <h2 className="text-2xl">{draft.toolId ? "Edit listing" : "List a tool"}</h2>
        <Field label="Name">
          <input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category">
            <select
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value as Category })}
            >
              {CATEGORIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Condition">
            <select
              value={draft.condition}
              onChange={(event) => setDraft({ ...draft, condition: event.target.value as Condition })}
            >
              {CONDITIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Short description">
          <textarea
            required
            rows={3}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
        </Field>
        {error ? <Notice>{error}</Notice> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {draft.toolId ? "Save changes" : "Publish listing"}
          </Button>
          {draft.toolId ? (
            <Button tone="quiet" onClick={() => setDraft(emptyDraft)}>
              Cancel edit
            </Button>
          ) : null}
          {!draft.toolId && tools?.length === 0 ? (
            <Button
              tone="quiet"
              onClick={() => {
                setError("");
                addSamples({}).catch((caught: unknown) => setError(errorText(caught)));
              }}
            >
              Add sample tools
            </Button>
          ) : null}
        </div>
      </form>
      <div className="mt-6 grid gap-3">
        {tools?.map((tool) => (
          <article key={tool.id} className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-line bg-card p-5">
            <div>
              <h2 className="text-2xl">{tool.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {tool.category} · {tool.condition}
              </p>
              <p className="mt-2">{tool.description}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Pill tone={tool.availability === "Available" ? "pine" : "clay"}>{tool.availability}</Pill>
              <Button
                tone="quiet"
                onClick={() =>
                  setDraft({
                    toolId: tool.id,
                    name: tool.name,
                    category: tool.category,
                    condition: tool.condition,
                    description: tool.description,
                  })
                }
              >
                Edit
              </Button>
              <Button
                tone="danger"
                onClick={() => {
                  setError("");
                  remove({ toolId: tool.id }).catch((caught: unknown) => setError(errorText(caught)));
                }}
              >
                Delete
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
