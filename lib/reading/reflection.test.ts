import { describe, expect, it } from "vitest";
import { pickReflection, reflectionHeadline, type ReflectionEvent, type ReflectionThought } from "./reflection";

const T = (id: string, pct: number, created: string, extra: Partial<ReflectionThought> = {}): ReflectionThought => ({
  id,
  positionPct: pct,
  chainRootId: id,
  isFinal: false,
  createdAt: created,
  ...extra,
});
const E = (thoughtId: string, outcome: ReflectionEvent["outcome"], shownAtPct: number): ReflectionEvent => ({ thoughtId, outcome, shownAtPct, resolvedAt: "2026-10-01T00:00:00Z" });

describe("pickReflection", () => {
  const a = T("a", 20, "2026-09-01T00:00:00Z");
  const b = T("b", 31, "2026-09-12T00:00:00Z");

  it("needs about 10 points of progress since the Thought", () => {
    expect(pickReflection([b], [], 40.99)).toBeNull();
    expect(pickReflection([b], [], 41)?.id).toBe("b");
  });

  it("picks the largest gap, one per check-in", () => {
    expect(pickReflection([a, b], [], 57)?.id).toBe("a");
  });

  it("continues from the newest Thought in a chain", () => {
    const r1 = T("r1", 50, "2026-09-26T00:00:00Z", { chainRootId: "b" });
    expect(pickReflection([b, r1], [E("b", "responded", 50)], 55)).toBeNull(); // r1 only 5 points back
    expect(pickReflection([b, r1], [E("b", "responded", 50)], 61)?.id).toBe("r1");
  });

  it("re-shows a skipped Thought at most once, after another threshold", () => {
    expect(pickReflection([b], [E("b", "skipped", 45)], 50)).toBeNull();
    expect(pickReflection([b], [E("b", "skipped", 45)], 55)?.id).toBe("b");
    expect(pickReflection([b], [E("b", "skipped", 45), E("b", "new_instead", 60)], 90)).toBeNull();
  });

  it("never resurfaces a final reflection", () => {
    expect(pickReflection([T("f", 100, "2026-10-01T00:00:00Z", { isFinal: true })], [], 100)).toBeNull();
  });
});

describe("reflectionHeadline (D62)", () => {
  const at = new Date("2026-09-26T12:00:00Z");
  it("uses pages when both positions are pages at least 5 apart", () => {
    expect(reflectionHeadline({ page: 84, createdAt: "2026-09-12T12:00:00Z" }, { page: 156, at })).toBe("72 pages later.");
  });
  it("falls back to days, then spelled-out weeks and months, never percentages", () => {
    expect(reflectionHeadline({ page: 84, createdAt: "2026-09-26T08:00:00Z" }, { page: 86, at })).toBe("A little later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-09-25T11:00:00Z" }, { page: null, at })).toBe("A day later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-09-21T12:00:00Z" }, { page: null, at })).toBe("5 days later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-09-12T12:00:00Z" }, { page: null, at })).toBe("Two weeks later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-09-04T12:00:00Z" }, { page: null, at })).toBe("Three weeks later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-08-10T12:00:00Z" }, { page: null, at })).toBe("A month later.");
    expect(reflectionHeadline({ page: null, createdAt: "2026-06-01T12:00:00Z" }, { page: null, at })).toBe("Three months later.");
  });
});
