# Post-launch backlog

P2 items: minor UX issues, visual polish and enhancements. **Deferred until after the MVP launch.** Nothing here blocks launch.

Severity guide (agreed 2026-11-28):
- **P0:** broken core functionality, security, privacy or data integrity. Fix immediately.
- **P1:** significant usability issue that stops a core journey. Fix before launch.
- **P2:** minor UX, visual polish, enhancements. Defer until after launch (this file).

## Book search and metadata

| # | Item | Found | Notes |
|---|---|---|---|
| 1 | Improve book search relevance | Phase 1 QA, 2026-11-28 | Searching "The Alchemist" returned a mix of results. |
| 2 | Prioritize appropriate language editions | Phase 1 QA, 2026-11-28 | An English search surfaced *O Alquimista* (Portuguese). Prefer the reader's language. |
| 3 | Rank original books above summaries and study guides | Phase 1 QA, 2026-11-28 | Summaries and guides should rank below the book itself. |
| 4 | Improve consistency between book titles, covers and edition metadata | Phase 1 QA, 2026-11-28 | Title, cover and page count can come from different editions. |
| 5 | Shared book title follows the first reader's choice | Phase 1 QA, 2026-11-28 | Books are cached once per *work* (`works` table) and shared by all readers. The first reader added The Alchemist as "O Alquimista", so every later reader sees the Portuguese title. Related to #2 and #4. |

## Performance

| # | Item | Found | Notes |
|---|---|---|---|
| 6 | Today loads the same data several times in a row | Phase 1 QA, 2026-11-28 | Supabase logs show ~4 repeated `user_books` + `check_ins` requests per Today load. Harmless at current scale. |

## Onboarding

| # | Item | Found | Notes |
|---|---|---|---|
| 7 | No visible option to skip book selection during onboarding | Phase 1 QA, 2026-11-28 | "Not reading anything right now" still leads to a book search. Consider a clear "Skip for now" that lands on an empty Today. |
| 8 | Evaluate whether manual percentage entry is intuitive | Phase 1 QA, 2026-11-28 | Entering 7% worked correctly; the question is whether readers understand and prefer it. Validate with early users before changing. |

## Shared layer and layout

| # | Item | Found | Notes |
|---|---|---|---|
| 9 | Desktop thread as a right side panel (440px) | Phases 2–6 build, 2026-11-28 | DESIGN §5 / Figma DK3 specify a side panel; V1 launches with the same sheet/dialog on all sizes. |
| 10 | Unread reply count on the Thought itself ("2 new") | Phases 2–6 build, 2026-11-28 | V1 shows total reply counts in Your margin and the Today notice line. |
| 11 | Content Security Policy header | Phases 2–6 build, 2026-11-28 | Other security headers are in place; add CSP once Supabase/Open Library origins are final. |
| 12 | Dates use UTC for "12 Sep" labels and reflection day counts | Phases 2–6 build, 2026-11-28 | Late-evening Thoughts can show the next day's date for readers west of UTC. |
| 13 | Book descriptions show raw Markdown (e.g. asterisks in Piranesi's) | Founder QA, 2026-11-28 | Open Library descriptions can contain Markdown; strip or render it. |
| 14 | Component-level UI tests (React Testing Library) for the check-in and finish flows | Finish-flow bug, 2026-11-28 | Needs a new dev dependency; the server guard and unit test cover the regression for launch. |
