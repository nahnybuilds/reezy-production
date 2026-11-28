"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog. */
  label: string;
  children: ReactNode;
  /** Expand to full height on mobile (while writing, DESIGN §5). */
  tall?: boolean;
  /** Pink surface — used only for the reflection moment (DESIGN §9.9). */
  tone?: "surface" | "pink";
};

/**
 * Figma: Sheet / dialog — a bottom sheet below 768px (24px top corners, grabber) and a centred 560px
 * dialog above. Escape and the scrim close it; focus moves in on open and returns on close.
 */
export function Sheet({ open, onClose, label, children, tall, tone = "surface" }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      const el = panel.current;
      if (!el) return;
      const target = el.querySelector<HTMLElement>("[autofocus], [data-autofocus]") ?? el;
      target.focus();
    }, 30);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      restore.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  const bg = tone === "pink" ? "bg-pink" : "bg-surface";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-scrim" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`relative flex w-full flex-col overflow-y-auto ${bg} shadow-sheet outline-none
          rounded-t-sheet px-6 pt-2.5 pb-[max(24px,env(safe-area-inset-bottom))]
          ${tall ? "max-h-[100dvh] min-h-[92dvh]" : "max-h-[92dvh]"}
          md:min-h-0 md:max-h-[88vh] md:w-[560px] md:rounded-block md:px-8 md:pt-8 md:pb-8 md:shadow-dialog`}
      >
        <span aria-hidden className="mx-auto mb-5 block h-[5px] w-9 shrink-0 rounded-full bg-rule md:hidden" />
        {children}
      </div>
    </div>
  );
}
