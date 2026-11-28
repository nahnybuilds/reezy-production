import type { ThoughtLike } from "./thoughts";

/** Columns needed to show a Thought. */
export const THOUGHT_COLUMNS =
  "id, body, position_pct, position_page, position_unit, privacy, parent_thought_id, chain_root_id, is_final, created_at, edited_at" as const;

type ThoughtRow = {
  id: string;
  body: string | null;
  position_pct: number;
  position_page: number | null;
  position_unit: "page" | "percent";
  privacy: "private" | "shared";
  parent_thought_id: string | null;
  chain_root_id: string | null;
  is_final: boolean;
  created_at: string;
  edited_at: string | null;
};

export function toThought(r: ThoughtRow): ThoughtLike {
  return {
    id: r.id,
    body: r.body,
    positionPct: Number(r.position_pct),
    positionPage: r.position_page,
    positionUnit: r.position_unit,
    privacy: r.privacy,
    parentThoughtId: r.parent_thought_id,
    chainRootId: r.chain_root_id,
    isFinal: r.is_final,
    createdAt: r.created_at,
    editedAt: r.edited_at,
  };
}
