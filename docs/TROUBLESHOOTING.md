# Troubleshooting

Known issues and how they were solved, so we don't repeat the investigation.

## "Couldn't send the code" / `AuthRetryableFetchError: Failed to fetch` on Vercel Preview

**Dates:** first seen 2026-10-01, resolved 2026-11-28.

**Symptom:** on the Preview, tapping **Send code** failed with `AuthRetryableFetchError · 0: Failed to fetch`. Local development worked.

**Root cause:** a typo in the Vercel environment variable `NEXT_PUBLIC_SUPABASE_URL`. It was `https://drzrdvxvrhatlyunuyi.supabase.co` (one "r") instead of `https://drzrdvxvrrhatlyunuyi.supabase.co` (two r's). That host doesn't exist, so the browser request failed before reaching Supabase. Supabase logs showed **no** `/auth/v1/otp` requests at all, which is the giveaway. The local `.env.local` was correct.

**What it was not:** café Wi-Fi, the Supabase auth configuration, or the code. (The project being paused in Nov 2026 was a separate, later issue.)

**Fix:**
1. In Vercel → Settings → Environment Variables, recreate `NEXT_PUBLIC_SUPABASE_URL` with the exact value copied from Supabase → Project Settings → API → Project URL. Apply it to Production and Preview.
2. Redeploy **without the build cache**. `NEXT_PUBLIC_*` values are baked in at build time, so changing the variable alone does nothing.

**How to spot it next time:**
- Copy Supabase values from the dashboard; never type them.
- If an auth request "fails to fetch" and Supabase logs show nothing arriving, check the URL first.
- The Preview-only diagnostic (until removed) prints the Supabase host it is using. Compare it character by character with the project ref `drzrdvxvrrhatlyunuyi`.

## Supabase project paused (free plan)

Free projects pause after about a week of inactivity, and every request then fails. Resume it in the Supabase dashboard (Project → **Resume project**). The resume window is limited (the dashboard shows the deadline). After resuming, wait until the status is **Active / Healthy** before testing; it reports "coming up" for a minute or two.

## Finishing a book attached the final reflection to another book

**Date:** 2026-11-28 (found in founder QA on PR #3, fixed before merge).

**Symptom:** with two books Reading, finishing one showed "You finished {the other book}" and saved the final reflection to the other book.

**Root cause:** logging the finishing progress revalidated the page. Today re-rendered with the remaining Reading book, and the still-open check-in sheet took the new book from its props.

**Fix:** (1) no page refresh when a check-in finishes a book (the finish flow navigates to Your journey itself); (2) the check-in sheet snapshots the book it was opened for; (3) the server refuses a final reflection for a book that isn't finished (`thoughtTargetError`, unit tested).
