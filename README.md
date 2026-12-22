# Flatly

A shared household app for students. Built with React, strict TypeScript, Vite, Tailwind, TanStack Query and Supabase Auth, PostgreSQL and Realtime.

## Local development

Use Node 24, npm and Docker Desktop with Linux containers. Run from the project root. On Windows use npm.cmd and npx.cmd if PowerShell blocks scripts.

```sh
npm ci
npx supabase start -x studio,imgproxy,storage-api,edge-runtime,logflare,vector,supavisor
npx supabase status
```

Copy .env.example to .env.local. Fill in the local API URL and publishable key from status. Keep privileged keys out of Vite, Git and browser tests. VITE_APP_NAME controls the wordmark.

```sh
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. The public demo runs in memory. Use Get started to create an account or open the last selected household. Register two accounts in separate browser profiles. Create a space in one, open Members from the header and create a link. Open it in the other profile. The fragment is removed on arrival. Registration with email confirmation preserves the invitation for that account in the same browser for up to 48 hours. Redemption, cancellation and logout clear the pending invite.

The CLI applies supabase/migrations on first startup. For an existing local stack, run `npx supabase migration up --local` before starting the updated frontend. It requires the household_ledger function. For a **disposable local database only**, `npx supabase db reset --local` destroys local data and replays the migrations. Local email confirmation defaults to off. When enabled, check local Mailpit on port 54324. Allow the login redirect on your app origin in Supabase Auth. Stop services with `npx supabase stop`.

## Verification

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
npm run e2e
```

Browser checks use installed Microsoft Edge and a local Supabase stack with confirmation off. Keep port 5173 free or run this app there. The collaboration test creates new local users. Run `npm run e2e -- layout` for isolated responsive checks.

For direct SQL tests in PowerShell, set FLATLY_TEST_DB to the **local disposable** PostgreSQL URL printed by status.

```powershell
$env:FLATLY_TEST_DB = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
node tests/db.mjs
npx supabase gen types typescript --local | Set-Content src/lib/database.ts -Encoding utf8
npx prettier --write src/lib/database.ts
```

The database test creates temporary users and cleans up its own records. The type generator reads the public schema. tests/local.sql is an optional minimal auth shim for an empty standalone PostgreSQL cluster only. Never apply it to Supabase.

For the separate confirmation test, set auth.email.enable_confirmations to true in supabase/config.jsonc, stop and start the local stack, then run `$env:FLATLY_CONFIRMATION='1'; npm run e2e -- confirmation` in PowerShell. Restore false and restart before the normal suite. Clear the flag in that terminal with `Remove-Item Env:FLATLY_CONFIRMATION`.

For dashboard screenshots use the following commands in PowerShell. This creates separate local accounts, stores their logins in ignored .local-fixture.json and captures docs/home-*.png.

```powershell
node --env-file=.env.local tests/fixture.mjs --dashboard
$env:FLATLY_SCREENSHOTS = '1'
npm run e2e -- screens
node tests/captures.mjs
node tests/visual.mjs
```

Keep Vite running on port 5173 while running the two Node scripts. The first captures local fixture screens for the gallery. The second checks both themes and writes the screenshots in docs. The following commands reproduce the production checks and record the four effects. The motion script starts a local preview on port 4173, uses Playwright's video recorder and writes docs/profile.json. Use an installed Edge browser and Playwright's matching ffmpeg binary. Install the latter with `npx playwright install ffmpeg` if needed.

```powershell
npm run build
node tests/motion.mjs
$env:FLATLY_SCREENSHOTS='1'
npm run e2e -- --grep-invert 'confirm a new account' --workers=3
```

Use the separate confirmation run described above while confirmation is enabled. See [motion verification](docs/effects.md) for the recording links, test conditions and performance measurements. Photo credits and package licenses are in [assets](docs/assets.md).

For the clean four-person expense scenario follow the [SEPM walkthrough](docs/walkthrough.md). See the [schema](docs/schema.md) and [verification notes](docs/progress.md).

## Release

Use a GitHub feature branch and pull request. Apply reviewed SQL migrations in order to a separate authorised Supabase test project before a preview. Use a dedicated project per environment. Enable the required Auth providers and set Site URL and redirect allowlists for the exact origin and /login. Confirm Realtime publication membership after migration.

In Vercel choose Vite, install with npm ci, build with npm run build and serve dist. Set the browser environment variables for each target before building. vercel.json routes nested SPA requests to index.html. Test a direct refresh on a space URL.

To roll back, promote the previous compatible Vercel deployment. Stop writes if the schema changed incompatibly. Back up the database and use a reviewed corrective migration, or restore a tested backup into a separate project and verify it before switching connections. Never reset a shared project.
