# TODO

Prioritized project task list. Phase 0 foundation is merged in `reezy-production`; Phase 1 merged (PR #2). Phases 2–6 built in PR #3 (2026-11-28); Phase 7 hardening in progress.

## Housekeeping (separate from V1 build, D61)

- [ ] Check whether `reezy-kunal/backend/.env.docker` holds real secrets. If so, rotate them and remove the file from that repo.
- [ ] Confirm you own or have admin access to: Supabase, Render, Google Cloud (OAuth), Expo/EAS, Stripe, Cloudinary, Mixpanel
- [ ] Check which old services are still running or billing (Render, Supabase, Cloudinary), and decide when to shut them down
- [ ] Repository-specific GitHub authentication, so Reezy (`nahnybuilds`) and Flurr (`flurr-nyc`) work independently without switching the active `gh` account. (On 2026-11-28 a push failed because `flurr-nyc` was active; fixed by switching to `nahnybuilds`.) Options: per-repo credentials or SSH host aliases. Not a launch blocker.
- [ ] Vercel build warnings (P2, not launch blockers, reviewed 2026-11-28): (1) `npm warn Unknown env config "cache-dir"` comes from Vercel's build environment, not this repo (there is no `.npmrc`); (2) `unrs-resolver` postinstall not covered by `allowScripts` is a dev-only lint dependency (via `eslint-config-next`), unused by the build and the running app. Revisit when npm's next major version lands. Don't approve install scripts unless a build actually fails.

## Next: implementation plan approval

- [x] Founder approves `docs/IMPLEMENTATION.md` (with D60–D62)
- [x] Founder approves the schema (9 tables, D63), then start Phase 0
- [x] Draft V1 Terms + Privacy placeholder pages (marked DRAFT) for founder review (Phase 1)

## Launch checklist (before public launch) — living document

Speed to launch, without compromising security, privacy, authentication or data integrity. Google sign-in is **deferred** (not required for launch).

- [x] **Email delivery (requirement):** Resend (account `nahnyonga@tharro.co`) with `reezy.me` verified; Supabase custom SMTP enabled; sign-in emails delivered from `info@reezy.me` (founder-confirmed 2026-11-28).
- [x] Resend API key rotated; new key set in Supabase SMTP and Vercel; delivery with the new key verified (founder, 2026-11-28). The app itself never reads a Resend key (auth email goes through Supabase SMTP), so the Vercel copy can be removed.
- [x] Old Resend key revoked; rotation complete (founder, 2026-11-28).
- [ ] **Founder:** remove the unused Resend key variable from Vercel (the app never reads it).
- [x] `info@reezy.me` is the official contact; inbound forwarding tested (founder, 2026-11-28).
- [x] Remove the temporary auth diagnostic (2026-11-28, `8ef6167`)
- [ ] Production smoke test after merging to `main`: sign in + add a book on the Production URL
- [ ] Dev preview pages `/dev/foundations` and `/dev/phase-1` return 404 on Production. Already coded (`VERCEL_ENV === "production"` → `notFound()`); they show sample data only, make no writes, and are marked noindex. Verify during the Production smoke test.
- [ ] Domain `reezy.me` connected to Vercel; Supabase Site URL and redirect URLs updated to match
- [ ] Vercel commercial (Pro) plan (D61)
- [x] Terms of Service and Privacy Policy published at `/terms` and `/privacy` from `docs/legal/` (founder drafts + factual corrections to match V1); consent line on Welcome and the email sign-in screen; links in You settings
- [x] Legal decisions approved (D67): operator Nahnyonga Todmia (New York, US), 18+, US launch, four Privacy corrections, manual moderation and privacy requests
- [x] Age requirement shown in the consent line on Welcome and email sign-in (no age collection or gate)
- [ ] At public launch: set `LEGAL_EFFECTIVE_DATE` to the launch date and `LEGAL_APPROVED = true` (removes the draft note, allows indexing)
- [ ] `/terms` and `/privacy` return 200 signed out on Production (part of the Production smoke test)
- [x] Logo and worm: placeholders are hidden on Production until the final files arrive (shown on Previews for design review; `SHOW_BRAND_PLACEHOLDERS` in lib/brand.ts)
- [ ] Decide how to keep Supabase from pausing: the free plan pauses after about a week without activity, which would take the live demo down (Supabase Pro, or regular activity)
- [ ] Performance tidy-up migration (see Phase 0 below)
- [x] `rls_auto_enable` security finding reviewed: not a risk (2026-11-28, see `docs/QA.md`)

## Before broader distribution or monetization

- [ ] Formal legal review of the Terms and Privacy Policy (age, moderation, copyright, jurisdiction-specific privacy rights; governing law and dispute resolution are not yet in the Terms)
- [ ] Register a DMCA designated agent with the US Copyright Office if relying on safe harbor for user content
- [ ] Form a separate legal entity for Reezy and update the operator in both documents

## Outstanding brand assets (pre-launch design tasks, tracked separately)

Placeholders are currently visible. Before public launch, replace them, or hide them if the final assets aren't ready. This must not delay launch.

- [ ] Logo: final vector from the designer → replace `LogoSlot`
- [ ] Worm mascot: final vector from the designer → replace `WormSlot` (six placements, DESIGN.md §8)

## QA and post-launch

- Launch requirements: the **Launch checklist** above
- Phase acceptance tests and results: `docs/QA.md`
- Deferred P2 items: `docs/POST_LAUNCH_BACKLOG.md`
- Known issues and fixes: `docs/TROUBLESHOOTING.md`

## Phase 0: foundations (in `reezy-production`, D65)

- [x] Reezy Production database: 6 migrations applied, explicit grants, 24 rollback-only checks passed (D64)
- [x] Canonical repo `nahnybuilds/reezy-production` created; local access via repo-local `gh` credential helper
- [x] Docs, migrations and database tests copied in verbatim; foundation ported to a fresh Next.js 16 scaffold (first PR)
- [x] **Founder:** review and merge the foundation PR
- [x] **Founder:** import `nahnybuilds/reezy-production` into Vercel (Hobby, no purchase); add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` → first preview deployment
- [x] **Founder:** Supabase Auth: Site URL + `/auth/callback` redirects; email code template (`{{ .Token }}`, 6 digits, 600s)
- [ ] **Founder:** Google provider (Google Cloud steps); the Welcome button appears automatically once enabled
- [ ] Performance tidy-up migration before launch: wrap `auth.uid()` as `(select auth.uid())` in policies; index 6 unindexed foreign keys

## Then: core loop (build in this order)

- [x] Phase 1: Auth (email one-time code; Google button hidden until configured) plus minimal onboarding (find a book → Reading + progress, or Want to Read), first-run Today, minimal Want to Read Today
- [x] `SUPABASE_SECRET_KEY` confirmed working in the Vercel **Preview** environment (2026-11-28). Add it to local `.env.local` yourself if you want to add books locally.
- [x] Book search on Open Library; cache works (editions deferred, D63)
- [x] Library statuses (Want to Read / Reading / Finished) and My Books
- [x] Progress logging: page or %, "How many pages is your copy?", normalization, and status auto-updates
- [x] Today screen: most recently updated Reading book, switcher, Log Progress, Leave a Thought
- [x] Check-in flow: "Anything you want to remember?", Thought, Just Me / Shared
- [x] Thoughts: create, edit text/privacy, delete, per-book history
- [x] Reflection: eligibility rule, chains, skip limit, response as a linked Thought
- [x] Finishing: reading journey plus the final question as a Thought at 100%

## Later: shared layer and polish

- [x] Book page with the spoiler-aware shared conversation
- [x] Likes and replies (inheriting the parent position, with the "up to this point" UI note)
- [x] In-app "recent replies" on Today
- [x] Report action plus reports table
- [x] You: display name, avatar (Supabase Storage), Thought history, inline settings
- [ ] Responsive QA on desktop and mobile; accessibility pass (founder QA session before launch)

## Done

- [x] Project docs created (CLAUDE.md, PRODUCT, DECISIONS, ARCHITECTURE, TODO)
- [x] Product open questions resolved (D12–D33)
- [x] Read-only audit of `reezy-kunal`
- [x] V1 stack approved (D34); email + Google sign-in (D35)
- [x] V1 UX approved and recorded in DESIGN.md (D36–D45)
- [x] Visual system approved and locked in DESIGN.md §9 (D46–D50)
- [x] Figma file created; 01 — Foundations page built
- [x] Brand font switched to Rammetto One (D52)
- [x] V1 design sprint in Figma: core loop (02), complete mobile (03), desktop (04), prototype
- [x] Brand integration pass (D58): covers, worm placements, reflection, Readers marginalia, Today, navigation
