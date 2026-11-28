/**
 * Reflection rules (PRODUCT §5; D18, D30, D31, D37, D62). Plain logic, no AI. Unit tested.
 */

export const REFLECTION_THRESHOLD = 10; // percentage points of normalized progress (D18)

export type ReflectionThought = {
  id: string;
  positionPct: number;
  chainRootId: string | null;
  isFinal: boolean;
  createdAt: string;
};

export type ReflectionEvent = {
  thoughtId: string;
  outcome: "shown" | "responded" | "skipped" | "new_instead";
  shownAtPct: number;
  resolvedAt: string | null;
};

/**
 * Pick the Thought to resurface after a check-in at `currentPct`, or null.
 * 1. Candidates are the newest non-final Thought in each chain (D31).
 * 2. A candidate needs at least 10 points of progress since it was written.
 * 3. Never declined, or declined once with another 10 points since then; declined twice → never again (D30).
 *    "Write something new instead" counts as declining.
 * 4. Pick the largest gap (the most surprising). One per check-in.
 */
export function pickReflection(thoughts: ReflectionThought[], events: ReflectionEvent[], currentPct: number): ReflectionThought | null {
  const newestInChain = new Map<string, ReflectionThought>();
  for (const t of thoughts) {
    const root = t.chainRootId ?? t.id;
    const cur = newestInChain.get(root);
    if (!cur || t.createdAt > cur.createdAt) newestInChain.set(root, t);
  }

  let best: ReflectionThought | null = null;
  for (const t of newestInChain.values()) {
    if (t.isFinal) continue;
    const gap = currentPct - t.positionPct;
    if (gap < REFLECTION_THRESHOLD) continue;
    const declined = events.filter((e) => e.thoughtId === t.id && (e.outcome === "skipped" || e.outcome === "new_instead"));
    if (declined.length >= 2) continue;
    if (declined.length === 1 && currentPct - declined[0].shownAtPct < REFLECTION_THRESHOLD) continue;
    if (events.some((e) => e.thoughtId === t.id && e.outcome === "responded")) continue;
    if (!best || gap > currentPct - best.positionPct) best = t;
  }
  return best;
}

const SPELLED = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const DAY = 86_400_000;

/**
 * Narrative headline, never a percentage (D62):
 * 1. Both positions entered as pages on the same copy and ≥ 5 pages apart → "N pages later."
 * 2. Otherwise ≥ 1 day → "N days later." (1–13), then weeks and months spelled out.
 * 3. Otherwise → "A little later."
 */
export function reflectionHeadline(
  then: { page: number | null; createdAt: string },
  now: { page: number | null; at: Date },
): string {
  if (then.page !== null && now.page !== null && now.page - then.page >= 5) return `${now.page - then.page} pages later.`;
  const days = Math.floor((now.at.getTime() - new Date(then.createdAt).getTime()) / DAY);
  if (days < 1) return "A little later.";
  if (days === 1) return "A day later.";
  if (days < 14) return `${days} days later.`;
  if (days < 21) return "Two weeks later.";
  if (days < 30) return "Three weeks later.";
  if (days < 60) return "A month later.";
  if (days < 365) return `${SPELLED[Math.min(12, Math.floor(days / 30))]} months later.`;
  return days < 730 ? "A year later." : "Years later.";
}
