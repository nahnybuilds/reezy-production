# Reezy V1 legal implementation

These are founder-review drafts, not legal advice. Integrate during the final launch milestone, without interrupting current feature work.

## Implementation
- Publish TERMS_OF_SERVICE.md at /terms and PRIVACY_POLICY.md at /privacy as public, responsive, readable pages using the existing design system.
- Link both pages on Welcome/sign-up before requesting an email code, and in You/settings. Keep them accessible while signed out. Suggested copy: By continuing, you agree to our Terms of Service and acknowledge our Privacy Policy.
- Do not introduce a new consent database or redesign onboarding without approval. Ensure the chosen acceptance mechanism is appropriate for the final terms.
- Confirm account deletion and content reporting are functional before public launch; do not merely add links to unfinished features.
- Verify both routes return 200 when signed out, links work on mobile and desktop, and no authentication middleware blocks them. Include in final launch QA.

## Founder confirmations before publishing
- Confirm the legal operator's exact name and jurisdiction; do not assume Tharro Labs is a registered entity. Insert the correct operator in both documents and a business mailing address if legally required.
- Confirm info@reezy.me receives inbound support/privacy messages (outbound Resend verification does not establish an inbox).
- Confirm minimum age. Draft assumes 13+ with guardian permission for minors; this is not an approved product decision. Confirm launch geography and any additional youth/privacy requirements. Do not silently add age collection or gates.
- Verify actual code, database deletion behavior (including replies, shared content, avatars, logs and backups), provider retention, visibility rules, and any analytics, AI, cookies, or additional providers. Revise the policy to match reality. Do not promise deletion or privacy behavior not implemented.
- Confirm no sale or advertising-related sharing of personal data and no undisclosed tracking. If analytics or AI is present, document actual data flows and update disclosures as needed.
- Confirm effective date is actual publication date. Obtain legal review as appropriate, particularly for minors, community moderation, copyright reporting and jurisdiction-specific privacy rights.
- Verify replacement Resend key is active in deployed environments and old exposed key revoked after all dependencies have been migrated. Do not put credentials in docs or commits.

Report discrepancies and launch blockers to founder in one concise batch. Keep internal implementation notes out of public pages. No unrelated scope expansion.
