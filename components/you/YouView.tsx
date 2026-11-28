"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "@/app/actions/reading";
import { MarginList } from "@/components/thoughts/MarginList";
import { Button } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import type { ThoughtLike } from "@/lib/reading/thoughts";

export type BookThoughts = { olWorkKey: string; title: string; author: string | null; coverId: number | null; thoughts: ThoughtLike[] };

function initials(name: string | null, email: string | null) {
  const src = name?.trim() || email?.split("@")[0] || "?";
  const parts = src.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase();
}

export function YouView({ name, email, books }: { name: string | null; email: string | null; books: BookThoughts[] }) {
  const [filter, setFilter] = useState<"all" | "shared">("all");
  const [settings, setSettings] = useState(false);
  const shown = books
    .map((b) => ({ ...b, thoughts: filter === "all" ? b.thoughts : b.thoughts.filter((t) => t.privacy === "shared") }))
    .filter((b) => b.thoughts.length);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-center gap-4">
        <span aria-hidden className="flex size-14 items-center justify-center rounded-full bg-pink text-body-strong text-plum">{initials(name, email)}</span>
        <span className="flex min-w-0 flex-col">
          <h1 className="truncate text-heading">{name ?? "You"}</h1>
          {!name && email && <span className="truncate text-label text-ink-muted">{email}</span>}
        </span>
      </header>

      <section aria-labelledby="thoughts-heading" className="flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 id="thoughts-heading" className="text-title">Your Thoughts</h2>
          <div role="group" aria-label="Filter Thoughts" className="flex rounded-full bg-rule p-[3px]">
            {(["all", "shared"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`min-h-8 rounded-full px-3.5 text-label ${filter === f ? "bg-surface text-ink" : "text-ink-muted"}`}
              >
                {f === "all" ? "All" : "Shared"}
              </button>
            ))}
          </div>
        </div>

        {shown.length ? (
          shown.map((b) => (
            <article key={b.olWorkKey} className="flex flex-col gap-4">
              <Link href={`/book/${b.olWorkKey}`} className="flex items-center gap-3">
                <Cover title={b.title} author={b.author ?? undefined} coverId={b.coverId} width={28} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-body-strong">{b.title}</span>
                  {b.author && <span className="truncate text-label text-ink-muted">{b.author}</span>}
                </span>
              </Link>
              <MarginList thoughts={b.thoughts} />
            </article>
          ))
        ) : (
          <p className="text-body text-ink-muted">
            {filter === "all" ? "Your Thoughts from every book will collect here." : "Thoughts you share with readers will show here."}
          </p>
        )}
      </section>

      <section aria-label="Settings" className="border-t border-rule pt-5">
        <button type="button" aria-expanded={settings} onClick={() => setSettings((s) => !s)} className="flex w-full items-center justify-between text-body-strong">
          Settings
          <svg aria-hidden width="12" height="7" viewBox="0 0 12 7" className={`text-ink-muted transition-transform ${settings ? "rotate-180" : ""}`}>
            <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {settings && (
          <div className="mt-4 flex flex-col items-start gap-3">
            {email && <p className="text-label text-ink-muted">Signed in as {email}</p>}
            <form action={signOut}>
              <Button type="submit" variant="secondary" size="sm">Sign out</Button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
