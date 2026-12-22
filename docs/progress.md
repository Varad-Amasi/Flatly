# Flatly v2
- [x] 1 Visual system, landing, effects and shell
- [x] 2 Database boundaries
- [x] 3 Accounts and onboarding
- [x] 4 Expenses and settlements
- [x] 5 Chores
- [x] 6 Groceries
- [x] 7 Collaboration
- [x] 8 Visual and functional verification

1. src/components, features/Landing, styles, docs/assets.md and public assets. npm run typecheck, npm run e2e -- layout failures, npm run e2e -- landing and node tests/visual.mjs passed. Fixed gallery transparency.

2. Replayed the migration into an empty standalone PostgreSQL database with tests/local.sql and stopped that instance. node tests/db.mjs passed there and on local Supabase. Regenerated local types via the Supabase CLI.

3. src/features/Account.tsx and tests/e2e/flatly.spec.ts. Added inline validation, tested invite generation and revocation, signup, login, first-space reveal, subsequent space creation, logout, outsider access and session restoration in Edge. Live four-member flow passed.

4. features/Expenses and tests/e2e/flatly.spec.ts. npm test, node tests/db.mjs and Playwright Flat 302 passed. Checked ₹1,200 split, partial, rejected and full repayments, no repeat on reload, and custom allocation without the payer.

5. src/components/Checklist.tsx keeps the requested state stable during a refetch. npm test -- chores and the live Flat 302 test passed. Verified failed updates roll back and stale edits show the new due date without losing form input.

6. npm test -- groceries, node tests/db.mjs and live browser checks passed. Verified rollback, duplicate handling, blank names, quantity conflict, purchase history, undo and unchanged balances.

7. src/main.tsx, features/Dashboard and useHouseholdSync. Live multi-session test passed including pending space switch. Playwright failures passed with a simulated 503, preserved form data, retry, session expiry and double submission. Fallback polling no longer cancels active requests.

8. README, docs/effects.md, tests/visual.mjs and tests/motion.mjs. Fixed moving sign-in link during registration validation. Lint, typecheck, production build, 10 unit/component tests, SQL tests, 11 default browser cases and 1 separate confirmation test passed. All 24 width/theme/page checks passed. Four WebM recordings, screenshots and profile saved. See effects.md for limitations.

## Regression review

- Replaced independent financial queries with a single PostgreSQL snapshot. Matching retries return the original receipt and changed payloads are rejected.
- Invitations can coexist. Confirmation can resume in another tab on the same browser. Issuing, revoking and redeeming links now lock the household first.
- Stale edits retain the draft until the student chooses Load latest. Failed checkbox feedback survives list updates. Module pages only request their own data.
- Removed unused Zod, the superseded balcony illustration and obsolete setup notes. Kept the browser capture tools and generated Supabase types.
