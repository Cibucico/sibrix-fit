# Sibrix Fit

Adaptive fitness coaching app for South Africa. Expo (SDK 57) + TypeScript + Supabase.
Project rules: [CLAUDE.md](CLAUDE.md). Build phases: [KICKOFF_PROMPT.md](KICKOFF_PROMPT.md).

## Run it

```bash
npm install
cp .env.example .env        # fill in the Supabase URL + publishable key
npm run web                 # or: npm start, then scan the QR code with Expo Go
```

Without a `.env` the app runs fully on-device (no sync).

## Checks

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Strict TypeScript |
| `npm run lint` | ESLint, including the no-hardcoded-text rule (use this, not `npx eslint`) |
| `npm test` | Jest: engine, sync, onboarding, i18n, contrast |
| `npm run test:rls` | Migrations + seed + RLS checks in a throwaway Postgres (needs Docker running) |
| `maestro test e2e/*.yaml` | Phone flows (see [e2e/README.md](e2e/README.md)) |

## Data

- `supabase/seed/*.seed.json` → `npm run seed:build` → `supabase/seed.sql` + `src/db/content-snapshot.json`
- `npm run i18n:sync` adds new English keys to the zu/xh/af/st files
- Supabase project `rdwgsvfsazcmtuflcond` (London). Push schema with `npx supabase db push`.
