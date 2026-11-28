import { describe, expect, it } from "vitest";
import { buildMargin, cleanThoughtBody, shortDate, thoughtPositionLabel, thoughtTargetError, type ThoughtLike } from "./thoughts";

function t(id: string, pct: number, extra: Partial<ThoughtLike> = {}): ThoughtLike {
  return {
    id,
    body: `thought ${id}`,
    positionPct: pct,
    positionPage: Math.round(pct * 2.72),
    positionUnit: "page",
    privacy: "private",
    parentThoughtId: null,
    chainRootId: id,
    isFinal: false,
    createdAt: `2026-09-${String(10 + Math.round(pct / 10)).padStart(2, "0")}T10:00:00Z`,
    editedAt: null,
    ...extra,
  };
}

describe("cleanThoughtBody", () => {
  it("trims and rejects empty or oversized text", () => {
    expect(cleanThoughtBody("  hello \r\n world  ")).toBe("hello \n world");
    expect(cleanThoughtBody("   ")).toBeNull();
    expect(cleanThoughtBody("x".repeat(4001))).toBeNull();
    expect(cleanThoughtBody("x".repeat(4000))).toHaveLength(4000);
  });
});

describe("thoughtPositionLabel", () => {
  it("uses the format the reader entered", () => {
    expect(thoughtPositionLabel({ positionUnit: "page", positionPage: 84, positionPct: 30.88 })).toBe("p. 84");
    expect(thoughtPositionLabel({ positionUnit: "percent", positionPage: null, positionPct: 56.6 })).toBe("57%");
    expect(thoughtPositionLabel({ positionUnit: "page", positionPage: null, positionPct: 12 })).toBe("12%");
  });
});

describe("shortDate", () => {
  it("omits the year only for the current year", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    expect(shortDate("2026-09-12T12:00:00Z", now)).toBe("12 Sep");
    expect(shortDate("2025-09-12T12:00:00Z", now)).toBe("12 Sep 2025");
  });
});

describe("buildMargin", () => {
  it("orders by position and groups a reflection chain under its original Thought", () => {
    const a = t("a", 4);
    const b = t("b", 31);
    const c = t("c", 15);
    const r1 = t("r1", 57, { parentThoughtId: "b", chainRootId: "b", createdAt: "2026-09-26T10:00:00Z" });
    const r2 = t("r2", 80, { parentThoughtId: "r1", chainRootId: "b", createdAt: "2026-10-05T10:00:00Z" });
    const margin = buildMargin([r2, b, a, r1, c]);
    expect(margin.map((m) => m.thought.id)).toEqual(["a", "c", "b"]);
    expect(margin[2].reflections.map((r) => [r.thought.id, r.reflectingOn?.id])).toEqual([["r1", "b"], ["r2", "r1"]]);
  });

  it("shows a reflection on its own when its original Thought is gone", () => {
    const orphan = t("r", 50, { parentThoughtId: "gone", chainRootId: "gone" });
    expect(buildMargin([orphan]).map((m) => m.thought.id)).toEqual(["r"]);
  });
});

describe("thoughtTargetError — finishing one book while another stays Reading (regression, 2026-11-28)", () => {
  // Bug: finishing Piranesi while O Alquimista was also Reading saved the final reflection to O Alquimista.
  // The server now refuses a final reflection for any book that isn't finished.
  it("accepts the final reflection on the book that was just finished", () => {
    expect(thoughtTargetError({ isFinal: true, status: "finished" })).toBeNull();
  });
  it("refuses a final reflection on the other book that is still Reading", () => {
    expect(thoughtTargetError({ isFinal: true, status: "reading" })).toMatch(/finished book/);
  });
  it("still allows ordinary Thoughts on Reading and Finished books, never on Want to Read", () => {
    expect(thoughtTargetError({ isFinal: false, status: "reading" })).toBeNull();
    expect(thoughtTargetError({ isFinal: false, status: "finished" })).toBeNull();
    expect(thoughtTargetError({ isFinal: false, status: "want_to_read" })).toMatch(/Start reading/);
  });
});
