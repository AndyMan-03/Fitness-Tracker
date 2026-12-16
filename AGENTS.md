# Fitness Tracker (repo and code name: RepWise): guide for AI assistants (ChatGPT, Codex, etc.)

Read this before changing anything. The owner is not a developer; explain changes in plain words.

## What is live

- **Phone app** (what people use): `mobile/`, an Expo + React Native Web app published as an installable web app
  at https://andyman-03.github.io/Fitness-Tracker/ (iPhone: Safari → Share → Add to Home Screen).
- **Desktop app** (old, optional): `app.py`, `templates/`, `static/`. A Flask + SQLite app run locally. Not deployed.

## How publishing works

Every push to `main` runs `.github/workflows/pages.yml`: `npm ci`, `npm test`, `npm run build:web`, then deploys
`mobile/dist` to GitHub Pages (about 2 minutes). If tests fail, nothing is published. Installed phones pick up the
new version automatically the next time the app is opened or brought to the foreground (see `public/sw.js` and the
service-worker code in `src/app/_layout.tsx`).

## Accounts and data (Supabase)

- Supabase project ref `wfqsfrgdcfetrcemipql` (free plan), dashboard: https://supabase.com/dashboard/project/wfqsfrgdcfetrcemipql
- Email/password sign-in only. Email confirmation is off so friends can sign up instantly.
- One table, `public.workouts` (`user_id`, `id`, `data` jsonb, `deleted`, `updated_at`). Row level security
  means each user can only read and write their own rows. Full SQL: `supabase/schema.sql`
  (paste it into the Supabase SQL editor to recreate everything).
- The URL and publishable key in `pages.yml` and `mobile/.env` are public by design. Never put the
  `service_role`/secret key or a database password in this repo.
- `.github/workflows/keepalive.yml` calls the `ping()` function every 3 days so the free project doesn't pause.
  If it pauses anyway, click Restore in the Supabase dashboard.

The app is local-first: workouts are saved on the device (AsyncStorage) and synced in the background.
Offline edits queue up and sync later. Deleted workouts become rows with `deleted = true` so other devices remove them.

### Friends and reminders backend
- Tables `friend_stats`, `follows`, `cheers`, `push_subscriptions` and functions `add_friend`, `remove_friend`, `is_friend` are in `supabase/schema.sql`.
- `supabase/functions/send-reminders` (Deno edge function, deployed with `npx supabase functions deploy send-reminders --remote=wfqsfrgdcfetrcemipql --no-verify-jwt --use-api`) sends due reminders. Its secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` live only in Supabase (Edge Functions → Secrets). If you replace the VAPID pair, update the public key in `src/lib/reminders.ts`; existing devices must turn reminders on again.
- A pg_cron job named `send-reminders` calls it every 5 minutes with header `x-cron-secret`. To recreate: `select cron.schedule('send-reminders', '*/5 * * * *', $$ select net.http_post(url := 'https://wfqsfrgdcfetrcemipql.supabase.co/functions/v1/send-reminders', headers := jsonb_build_object('x-cron-secret', '<CRON_SECRET>', 'Content-Type', 'application/json'), body := '{}'::jsonb) $$);`

## Code map (`mobile/`)

| Path | What it is |
|---|---|
| `src/app/` | Screens (Expo Router: each file is a route). `(tabs)/` holds Home (`index`), Library, History, Progress, Records |
| `src/app/_layout.tsx` | Root: sign-in gate, store provider, service-worker registration |
| `src/components/AuthScreen.tsx` | Sign in / Create account screen |
| `src/components/ui.tsx` | Shared UI: `Screen`, `Card`, `Button`, `Field`, `Chip`, workout rows |
| `src/lib/store.tsx` | All app state: workouts, settings, live workout, sync to Supabase |
| `src/lib/docs.ts` | Per-user docs (profile, custom workouts, weekly plan). Each syncs as a `workouts` row with id `doc:<name>` and `deleted: true` (so old clients ignore it); newest `updatedAt` wins. Add new synced settings here |
| `src/lib/profile.ts` | Personal stats (height, age, weight log, body measurements) |
| `src/lib/custom.ts`, `src/app/plan-edit.tsx` | Custom workouts (same shape as library plans) and their editor |
| `src/lib/schedule.ts`, `src/app/planner.tsx`, `src/components/TodayPlan.tsx` | Weekly plan and the Home "Today's Plan" card |
| `src/lib/quotes.ts` | Daily quote under the Home greeting |
| `src/lib/photos.ts`, `src/app/photos.tsx` | Progress photos: device-only IndexedDB (web), shrunk to 1280px JPEG; not synced or backed up |
| `src/lib/social.ts`, `src/lib/leaderboard.ts`, `src/app/friends.tsx`, `src/components/FriendsCard.tsx` | Friends: friend codes, weekly challenge leaderboard, cheers. Each signed-in user's weekly totals and day streak are published to `friend_stats` (store.tsx); RLS shows rows only to friends |
| `src/lib/reminders.ts`, `src/components/ReminderSettings.tsx`, `public/sw.js` (push handlers) | Workout reminders via Web Push (iPhone: Home Screen app only). Holds the public VAPID key |
| `src/app/profile.tsx`, `src/components/ProfileCard.tsx` | Profile editor and its Home card |
| `src/lib/training.ts`, `src/app/plates.tsx` | Plate math, rep-goal progression tips (shown in the live workout), plate calculator screen |
| `src/lib/sync.ts` | Pure sync helpers (diffing, merging, tombstones), tested in `tests/sync.test.ts` |
| `src/lib/auth.tsx`, `src/lib/supabase.ts` | Sign-in state and the Supabase client |
| `src/lib/stats.ts` | Workout type, PRs and per-exercise bests, streaks, totals |
| `src/lib/health.ts` | Apple Health `export.zip`/`export.xml` import (no live HealthKit, it's a web app) |
| `src/lib/theme.ts` | Colors and fonts |
| `src/data/library.ts` | Workout library data. **Generated** by `scripts/import-library.mjs`; don't hand-edit |
| `src/data/programs.ts` | Healthline workout programs (16 workouts, 49 extra exercises), merged into the library in `src/lib/library.ts`. **Generated** by `scripts/import-programs.mjs` from `scripts/healthline-programs.json`; edit the JSON, then rerun it and `scripts/import-photos.mjs`. A block with `rest: 0` is supersetted with the next block |
| `src/data/photos.ts`, `public/library/photos/` | Exercise photos (start/finish) from the public-domain [free-exercise-db](https://github.com/yuhonas/free-exercise-db). **Generated** by `scripts/import-photos.mjs` from the id map in `scripts/exercise-photos.json`; exercises not in the map show their drawn card |
| `public/` | `index.html`, `manifest.json`, icons, `sw.js` (offline support), library images |
| `scripts/postbuild-web.mjs` | Fills the service worker's precache list after a build |

## Working on it

```bash
cd mobile
npm install
cp .env.example .env      # public Supabase settings for local runs
npx expo start --web      # local preview at http://localhost:8081
npm test                  # unit tests
npx tsc --noEmit          # type check
npx expo lint             # lint
npm run build:web         # production build into mobile/dist
```

Rules:
- Run `npm test`, `npx tsc --noEmit` and `npx expo lint` before pushing. All must pass.
- Add packages with `npx expo install <pkg>` (keeps versions compatible with the Expo SDK).
- Keep it mobile-first: test at a 390×844 viewport. Use `useSafeAreaInsets()` for anything touching the top
  or bottom edge (iPhone notch/home bar).
- Changes to the `workouts` table need matching SQL in `supabase/schema.sql`, run in the Supabase SQL editor.
- Never commit secrets, `.env` files, or personal workout data.
- More Expo-specific rules: `mobile/AGENTS.md`.

## If you're ChatGPT without repo access

Ask the owner to paste the relevant files (this guide plus the files from the code map), return complete
replacement files, and tell the owner exactly which file paths to replace. The owner can edit files directly on
github.com (open the file → pencil icon → Commit changes); committing to `main` publishes automatically.
