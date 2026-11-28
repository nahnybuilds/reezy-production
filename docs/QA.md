# QA log

Acceptance testing per build phase. Severity: P0 fix now · P1 fix before launch · P2 defer (see `POST_LAUNCH_BACKLOG.md`).
Priority: ship a functional MVP. Essential functional, privacy, security and data-integrity tests must pass; minor refinements are deferred.

## Phase 1 — Sign in and add a book

Environment: Vercel **Preview** for branch `phase-1/sign-in-and-add-a-book` (PR #2), Supabase **Reezy Production** (`drzrdvxvrrhatlyunuyi`).

### Passed

| Test | Date / time (ET) | How it was verified |
|---|---|---|
| Email one-time-code sign-in (desktop, home Wi-Fi, incognito) | 2026-11-28 ~2:16 pm | Code received; Supabase auth logs show `user_confirmation_requested` then OTP login and `user_signedup`. |
| Account and profile created on sign-up | 2026-11-28 2:16 pm | 1 row in `auth.users` (email confirmed) and 1 matching row in `profiles`, created by trigger. `display_name` empty as designed (D41). |
| Onboarding: search → select book → enter page → Start reading → Today | 2026-11-28 ~2:20 pm | *O Alquimista* (Paulo Coelho), p. 50 of 197. Today showed cover, author, progress and progress line. |
| Book, status and progress saved correctly | 2026-11-28 2:20 pm | `works`: 1 row. `user_books`: 1 row for the user, status `reading`, `copy_page_count` 197, `position_page` 50, `position_pct` 25.38 (= 50/197), `started_at` set. `check_ins`: 1 matching row. No duplicates, no errors in logs. |
| `SUPABASE_SECRET_KEY` works in Preview | 2026-11-28 2:20 pm | The server-side write to `works` succeeded (only the secret key may write that table, D64). |
| Session persists after hard refresh | 2026-11-28 ~2:22 pm | Still signed in on Today with the book and p. 50 of 197 intact. |
| Today on a real iPhone (viewing only) | 2026-11-28 | Rendered correctly. The full mobile sign-in and onboarding journey is still to run. |
| Signed-out visitor redirected to Welcome | 2026-11-28 | Manual test. At database level a signed-out visitor is refused access to `user_books`, `check_ins` and `profiles` (permission denied). |
| Second account sees only its own data | 2026-11-28 ~2:27 pm | Manual test, plus a database check simulating each signed-in account: each sees only its own reading records and check-ins (0 of the other's). Profiles (display name and avatar only, no email) are readable by signed-in users by design, for signatures on shared Thoughts. |
| "Not reading anything right now" → Want to Read | 2026-11-28 ~2:32 pm | *Atomic Habits* saved as `want_to_read` with no progress. |
| Want to Read → Start reading at 7% | 2026-11-28 ~2:34 pm | Same `user_books` row updated (no duplicate): status `reading`, `position_pct` 7.00, unit `percent`, `started_at` set, 1 check-in. |
| Returning user signs in with a code (existing account) | 2026-11-28 ~2:24 pm | Auth logs: code requested for the existing account, then an OTP login (`login_method: otp`). The returning-user (Magic Link) email delivered a usable code. Repo template `supabase/templates/magic_link.html` uses `{{ .Token }}`. |
| Returning user, 6-digit code typed (founder-confirmed) → skips onboarding → Today | 2026-11-28 ~3:00 pm | Auth logs 7:59:53 pm UTC code requested (`/otp`, existing account) → 8:00:10 pm UTC `/verify` succeeded, `login_method: otp`. Landed on Today with *O Alquimista* at p. 50 of 197. |
| Wrong code shows a friendly error | 2026-11-28 ~3:02 pm | `000000` auto-submitted after the 6th digit; fields cleared, focus returned to the first field, message "That code didn't work. Check it, or send a new one." Auth logs: `/verify` rejected with 403 `otp_expired` ("token has expired or is invalid"), twice, 5 s apart (two wrong entries). No session created. |
| Recovery: correct code still works after a wrong one, without resending | 2026-11-28 ~3:04 pm | Auth logs 8:04:39 pm UTC `/verify` succeeded, `login_method: otp`, same code request as 8:02:04 pm UTC (no new code sent). Landed on Today with the original book and progress intact. |
| Full mobile journey on a real iPhone (Safari Private Browsing): new-account sign-up with code → onboarding → search → page entry on numeric keypad → Start reading → Today | 2026-11-28 ~3:09 pm | Founder: Start reading stayed reachable with the keyboard open; no blocking layout issues. Auth logs: code requested 8:08:40 pm UTC, OTP login + `user_signedup` 8:09:06 pm UTC. Database: new user + profile (trigger); *Atomic Habits* **reused the existing `works` row** (`OL17930368W`, no new book record); `user_books` status `reading`, `copy_page_count` 322, `position_page` 50, `position_pct` 15.53 (= 50/322); 1 check-in. Simulated as this account: sees only its own 1 reading record and 1 check-in. |
| Unknown page count: "How many pages is your copy?" fallback | 2026-11-28 ~3:14 pm | New test account (#4). *$100M Money Models* (Alex Hormozi, `OL44353578W`), which has no page count on Open Library. Entered p. 40 → fallback appeared → entered 300 → Start reading → Today showed p. 40 of 300; persisted after refresh. Database: the 300 is stored **on the reader's record** (`user_books.copy_page_count` = 300), while the shared book keeps `works.page_count_median` = null (D63). `position_page` 40, `position_pct` 13.33 (= 40/300), status `reading`, 1 check-in. Simulated as this account: sees only its own record. |
| Returning-user sign-in after the diagnostic was removed (final Preview, commit `5e62ce8`) | 2026-11-28 ~3:26 pm | Auth logs: code requested 8:25:58 pm UTC, `/verify` succeeded 8:26:15 pm UTC (`login_method: otp`), no errors. Landed on Today with *O Alquimista* at p. 50 of 197. |
| Data integrity across all four test accounts (final) | 2026-11-28 ~3:15 pm | 4 users, 4 profiles (none missing), 3 works (no duplicates), 4 reading records (no duplicate user+book pairs), 4 check-ins, every check-in belongs to its reader. |
| Data integrity across all three test accounts | 2026-11-28 ~3:10 pm | 3 users, 3 profiles, 2 works (no duplicates), 3 reading records (no duplicate user+book pairs), 3 check-ins, every check-in belongs to its reader. |
| Data integrity across both accounts | 2026-11-28 | 2 users, 2 profiles, 2 works, 2 reading records; no duplicate works or reading records; every check-in belongs to its reader. |

### Still to run (essential)

- None. All planned Phase 1 functional tests passed (2026-11-28).

### Before merging PR #2

- [x] Remove the temporary diagnostic (reverted in `8ef6167`; friendly error messages unchanged)
- [x] Lint passes on the closeout code
- [x] Typecheck, 37/37 automated tests and production build pass locally on the founder's Mac (2026-11-28)
- [x] GitHub Actions CI (`check`: lint, typecheck, tests, build) and Vercel Preview succeeded on `5e62ce8`; Vercel build shows only the 3 known P2 warnings
- [x] PR #2 mergeable with no conflicts (GitHub `mergeable_state: clean`); founder authorized the merge (2026-11-28)
- Google sign-in stays hidden for the MVP launch (founder decision, 2026-11-28)

### Security findings

- **`rls_auto_enable` (Supabase security advisor, "public can execute SECURITY DEFINER function"): reviewed 2026-11-28, not a risk.** It is Supabase's own auto-enable-RLS helper (not in our migrations), attached to the `ensure_rls` event trigger. It returns `event_trigger`, so Postgres refuses to run it when called directly, and all it does is turn row-level security **on** for newly created tables. No change needed. Optional hygiene later: revoke EXECUTE from `anon`/`authenticated` to quiet the advisor.
- The other advisor findings (`readers_talking`, `thoughts_ahead`, `delete_my_account`) are intentional SECURITY DEFINER functions for signed-in readers (D45, D55, D60).

### Launch requirements

Tracked in the **Launch checklist** in `docs/TODO.md`.
