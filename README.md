# Flatly

A shared household app for students — split expenses, track chores, and keep one shared grocery list. Built with React 19, strict TypeScript, Vite, Tailwind CSS v4, TanStack Query, Motion, and a **local JSON store** (no Supabase, Docker, or deployment required).

## Local development

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173 (or the URL printed by Vite).

### Local JSON data & demo login

On first run, Flatly automatically creates **`data/flatly.json`** via a lightweight Vite dev-server endpoint (`/__flatly_db`) and seeds a demo **Flat 302** household with 4 roommates (`Ved`, `Varad`, `Dev`, `Tanvi`).

- **Demo sign-in:** `ved@flatly.local` / `flatly123` (also `varad@flatly.local`, `dev@flatly.local`, `tanvi@flatly.local` with the same password).
- You can also register new accounts, create new spaces, and invite flatmates with local single-use links (`/join#invite=...`).
- If you run a static production build (`npm run build && npx vite preview`), the app falls back to browser `localStorage` automatically.
- To reset all data back to the clean demo seed, delete `data/flatly.json` and clear your browser `localStorage` for the site.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Photo credits and package licenses are in [assets](docs/assets.md).
