"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { useClockReady } from "./use-member";
import { Notice } from "./ui";

export function PublicHome() {
  const { isSignedIn } = useAuth();
  const { ready, error } = useClockReady();
  const tools = useQuery(api.tools.listAvailablePublic, ready ? {} : "skip");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 py-10">
      <p className="font-display text-3xl">LendLoop</p>
      <h1 className="mt-6 max-w-xl text-5xl leading-tight">{"Borrow what you need. Lend what you don't."}</h1>
      <p className="mt-4 max-w-lg text-muted">
        A neighborhood tool library. The public catalog shows only a tool&apos;s name and category.
      </p>
      <div className="mt-8">
        {isSignedIn ? (
          <Link href="/browse" className="inline-flex rounded-full bg-ink px-5 py-3 text-sm font-medium text-card">
            Browse the library
          </Link>
        ) : (
          <SignInButton mode="redirect" forceRedirectUrl="/browse" signUpForceRedirectUrl="/browse">
            <button className="rounded-full bg-clay px-5 py-3 text-sm font-medium text-card" type="button">
              Sign in to lend or borrow
            </button>
          </SignInButton>
        )}
      </div>
      <section className="mt-12">
        <h2 className="text-2xl">Available now</h2>
        {error ? <Notice>{error}</Notice> : null}
        {tools === undefined ? <p className="mt-4 text-sm text-muted">Checking what is available…</p> : null}
        {tools && tools.length === 0 ? <p className="mt-4 text-sm text-muted">Nothing is listed yet.</p> : null}
        {tools && tools.length > 0 ? (
          <table className="mt-4 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th className="py-2 font-medium">Name</th>
                <th className="py-2 font-medium">Category</th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => (
                <tr key={`${tool.name}-${tool.category}`} className="border-b border-line">
                  <td className="py-3">{tool.name}</td>
                  <td className="py-3 text-muted">{tool.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </main>
  );
}
