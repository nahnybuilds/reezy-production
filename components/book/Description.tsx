"use client";

import { useState } from "react";

/** Collapsed book description with "more" (DESIGN §2). Newsreader: book descriptions use the reader voice. */
export function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <div>
      <p className={`whitespace-pre-line font-reader text-[17px] leading-[26px] text-ink-muted ${open || !long ? "" : "line-clamp-3"}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 text-label text-plum underline underline-offset-4">
          {open ? "less" : "more"}
        </button>
      )}
    </div>
  );
}
