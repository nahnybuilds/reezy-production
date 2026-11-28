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
| Today on a real iPhone | 2026-11-28 | Rendered correctly. |
| Signed-out visitor redirected to Welcome | 2026-11-28 | Manual test. At database level a signed-out visitor is refused access to `user_books`, `check_ins` and `profiles` (permission denied). |
| Second account sees only its own data | 2026-11-28 ~2:27 pm | Manual test, plus a database check simulating each signed-in account: each sees only its own reading records and check-ins (0 of the other's). Profiles (display name and avatar only, no email) are readable by signed-in users by design, for signatures on shared Thoughts. |
| "Not reading anything right now" → Want to Read | 2026-11-28 ~2:32 pm | *Atomic Habits* saved as `want_to_read` with no progress. |
| Want to Read → Start reading at 7% | 2026-11-28 ~2:34 pm | Same `user_books` row updated (no duplicate): status `reading`, `position_pct` 7.00, unit `percent`, `started_at` set, 1 check-in. |
| Returning user signs in with a code (existing account) | 2026-11-28 ~2:24 pm | Auth logs: code requested for the existing account, then an OTP login (`login_method: otp`). The returning-user (Magic Link) email delivered a usable code. Repo template `supabase/templates/magic_link.html` uses `{{ .Token }}`. |
| Data integrity across both accounts | 2026-11-28 | 2 users, 2 profiles, 2 works, 2 reading records; no duplicate works or reading records; every check-in belongs to its reader. |

### Still to run (essential)

- [ ] Confirm sign-in and adding a book were done on the iPhone, not only Today (P1)
- [ ] Unknown page count: "How many pages is your copy?" appears and saves (P1)
- [ ] Wrong code shows a friendly error (P1)

### Before merging PR #2

- [ ] Remove the temporary diagnostic commit (`2759c2f`)
- Google sign-in stays hidden for the MVP launch (founder decision, 2026-11-28)

### Security findings

- **`rls_auto_enable` (Supabase security advisor, "public can execute SECURITY DEFINER function"): reviewed 2026-11-28, not a risk.** It is Supabase's own auto-enable-RLS helper (not in our migrations), attached to the `ensure_rls` event trigger. It returns `event_trigger`, so Postgres refuses to run it when called directly, and all it does is turn row-level security **on** for newly created tables. No change needed. Optional hygiene later: revoke EXECUTE from `anon`/`authenticated` to quiet the advisor.
- The other advisor findings (`readers_talking`, `thoughts_ahead`, `delete_my_account`) are intentional SECURITY DEFINER functions for signed-in readers (D45, D55, D60).

### Launch requirements

Tracked in the **Launch checklist** in `docs/TODO.md`.
