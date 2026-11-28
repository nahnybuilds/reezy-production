import type { ReactNode } from "react";
import { BackLink } from "@/components/ui/BackLink";

/**
 * Set to true once the founder approves the final text (operator, minimum age, effective date). Until then
 * the pages carry a visible draft note.
 */
export const LEGAL_APPROVED = false;

const EMAIL = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/** Turn email addresses into mailto links; everything else is plain text. */
function inline(text: string, key: string): ReactNode[] {
  return text.split(EMAIL).map((part, i) =>
    i % 2 === 1 ? (
      <a key={`${key}-${i}`} href={`mailto:${part}`} className="text-plum underline underline-offset-2">{part}</a>
    ) : (
      part
    ),
  );
}

/** Minimal markdown for the legal documents: "# " title, "## " headings, "- " lists, paragraphs. */
function render(md: string): { title: string; body: ReactNode[] } {
  const blocks = md.replace(/\r\n/g, "\n").split(/\n{2,}/);
  let title = "";
  const body: ReactNode[] = [];
  blocks.forEach((block, b) => {
    const lines = block.split("\n").filter((l) => l.trim());
    if (!lines.length) return;
    if (lines[0].startsWith("# ")) {
      title = lines[0].slice(2).trim();
      if (lines.length > 1) body.push(<p key={b}>{inline(lines.slice(1).join(" "), `p${b}`)}</p>);
      return;
    }
    if (lines[0].startsWith("## ")) {
      body.push(<h2 key={b}>{lines[0].slice(3).trim()}</h2>);
      if (lines.length > 1) body.push(<p key={`${b}p`}>{inline(lines.slice(1).join(" "), `p${b}`)}</p>);
      return;
    }
    if (lines.every((l) => l.startsWith("- "))) {
      body.push(
        <ul key={b} className="flex list-disc flex-col gap-2 pl-5">
          {lines.map((l, i) => <li key={i}>{inline(l.slice(2), `l${b}-${i}`)}</li>)}
        </ul>,
      );
      return;
    }
    body.push(<p key={b}>{inline(lines.join(" "), `p${b}`)}</p>);
  });
  return { title, body };
}

/** Public, signed-out-readable legal page in the existing design system (proxy.ts lists /terms and /privacy as public). */
export function LegalPage({ markdown }: { markdown: string }) {
  const { title, body } = render(markdown);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-reading flex-col gap-6 px-6 pt-[54px] pb-16">
      <BackLink href="/welcome" />
      {!LEGAL_APPROVED && (
        <p role="note" className="rounded-block border border-plum bg-surface p-4 text-label text-plum">
          Draft for founder review. Not final.
        </p>
      )}
      <h1 className="text-heading">{title}</h1>
      <div className="flex flex-col gap-4 text-body text-ink [&_h2]:mt-4 [&_h2]:text-title">{body}</div>
    </main>
  );
}
