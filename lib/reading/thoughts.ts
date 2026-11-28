/**
 * Thought display helpers (PRODUCT §4, §5; DESIGN §2 "Your margin"). Pure functions, unit tested.
 */
import type { Unit } from "./position";

export const MAX_THOUGHT_LENGTH = 4000;

/** The one final question at 100% (PRODUCT §8, D28). */
export const FINAL_QUESTION = "Looking back, what changed most about how you saw this book?";

export type ThoughtLike = {
  id: string;
  body: string | null;
  positionPct: number;
  positionPage: number | null;
  positionUnit: Unit;
  privacy: "private" | "shared";
  parentThoughtId: string | null;
  chainRootId: string | null;
  isFinal: boolean;
  createdAt: string;
  editedAt: string | null;
};

export type MarginEntry<T extends ThoughtLike> = {
  thought: T;
  /** Later reflections in the same chain, oldest first, each with the Thought it answers. */
  reflections: { thought: T; reflectingOn: T | null }[];
};

/**
 * Which book a Thought may be saved to. A final reflection (D28) belongs only to a finished book — this
 * stops a finish flow from ever attaching it to a different, still-Reading book.
 */
export function thoughtTargetError(t: { isFinal: boolean; status: "want_to_read" | "reading" | "finished" }): string | null {
  if (t.status === "want_to_read") return "Start reading this book to leave a Thought.";
  if (t.isFinal && t.status !== "finished") return "The final reflection belongs to a finished book. Please try finishing again.";
  return null;
}

/** Trim and validate a Thought body. Returns null when it can't be saved. */
export function cleanThoughtBody(raw: string): string | null {
  const body = raw.replace(/\r\n/g, "\n").trim();
  if (body.length < 1 || body.length > MAX_THOUGHT_LENGTH) return null;
  return body;
}

/** "p. 84" when the reader used pages, otherwise "57%". */
export function thoughtPositionLabel(t: Pick<ThoughtLike, "positionUnit" | "positionPage" | "positionPct">): string {
  if (t.positionUnit === "page" && t.positionPage !== null) return `p. ${t.positionPage}`;
  return `${Math.round(t.positionPct)}%`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12 Sep" (Figma style; fixed English abbreviations so every runtime renders the same). Year only if not this year. */
export function shortDate(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const base = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === now.getUTCFullYear() ? base : `${base} ${d.getUTCFullYear()}`;
}

function byPosition<T extends ThoughtLike>(a: T, b: T) {
  return a.positionPct - b.positionPct || a.createdAt.localeCompare(b.createdAt);
}

/**
 * Your margin: Thoughts in page order, except that a reflection chain is grouped under its original
 * Thought (DESIGN §11 "Design decisions"). A reflection whose root is missing (deleted) shows on its own.
 */
export function buildMargin<T extends ThoughtLike>(thoughts: T[]): MarginEntry<T>[] {
  const byId = new Map(thoughts.map((t) => [t.id, t]));
  const roots: MarginEntry<T>[] = [];
  const children = new Map<string, T[]>();

  for (const t of thoughts) {
    const rootId = t.chainRootId ?? t.id;
    if (rootId !== t.id && byId.has(rootId)) {
      const list = children.get(rootId) ?? [];
      list.push(t);
      children.set(rootId, list);
    }
  }
  for (const t of thoughts) {
    const rootId = t.chainRootId ?? t.id;
    if (rootId === t.id || !byId.has(rootId)) {
      const kids = (children.get(t.id) ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      roots.push({
        thought: t,
        reflections: kids.map((k) => ({ thought: k, reflectingOn: k.parentThoughtId ? byId.get(k.parentThoughtId) ?? null : null })),
      });
    }
  }
  return roots.sort((a, b) => byPosition(a.thought, b.thought));
}
