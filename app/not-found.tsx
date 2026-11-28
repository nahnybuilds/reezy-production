import Link from "next/link";

/** Not found (Phase 7): a missing book or page. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center gap-3 px-6">
      <h1 className="text-title">We couldn&rsquo;t find that page.</h1>
      <p className="text-body text-ink-muted">It may have moved, or the link is incomplete.</p>
      <Link href="/" className="mt-2 inline-flex h-13 w-fit items-center rounded-full bg-plum px-7 text-body-strong text-paper">Go to Today</Link>
    </main>
  );
}
