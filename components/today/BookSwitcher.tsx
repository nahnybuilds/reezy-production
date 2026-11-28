"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Cover } from "@/components/ui/Cover";

export type SwitcherBook = { userBookId: string; title: string; authors: string[]; coverId: number | null; progressLabel: string };

/** The title ▾ switcher, only when the reader has more than one Reading book (PRODUCT §2, DESIGN §6: popover). */
export function BookSwitcher({ title, others }: { title: string; others: SwitcherBook[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative mt-[18px]">
      <h1 className="text-heading">
        <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-2.5">
          {title}
          <svg aria-hidden width="12" height="7" viewBox="0 0 12 7" className={`text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}>
            <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h1>
      {open && (
        <div id={listId} className="absolute left-1/2 z-20 mt-2 w-[300px] -translate-x-1/2 rounded-block border border-rule bg-surface p-2 text-left shadow-dialog">
          <p className="px-3 pt-2 pb-1 text-label text-ink-muted">Also reading</p>
          <ul>
            {others.map((b) => (
              <li key={b.userBookId}>
                <Link href={`/?book=${b.userBookId}`} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 hover:bg-paper">
                  <Cover title={b.title} author={b.authors[0]} coverId={b.coverId} width={28} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-strong">{b.title}</span>
                    <span className="text-label text-ink-muted">{b.progressLabel}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
