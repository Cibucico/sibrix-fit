# Sibrix Fit — Project Rules

## What this is
A mobile fitness coaching app for individuals, by Sibrix Group (South Africa).
It TEACHES people how to train and adapts to them. No gym admin, no multi-tenancy.
Positioning: "Your personal coach that learns you." Built for South Africa first.

## Stack (do not swap without asking)
- Expo (latest stable SDK, New Architecture) + TypeScript strict + Expo Router
- Supabase: Auth, Postgres, RLS, Storage, Edge Functions (Deno)
- TanStack Query (server state), Zustand (local state), Zod (validation)
- Local DB for offline-first: expo-sqlite, synced to Supabase
- react-native-vision-camera + MediaPipe pose landmarker (on-device only)
- expo-speech for voice cues, expo-notifications for reminders
- react-native-reanimated for animation, i18next for translations
- Anthropic API called ONLY from Supabase Edge Functions, model claude-sonnet-5-5
- RevenueCat for subscriptions (later phase)
- Testing: Jest for logic, Maestro for E2E flows

## Folder structure
- app/            Expo Router screens
- src/engine/     Pure TypeScript training engine (no React, no I/O)
- src/pose/       Pose detection, rep counting, form rules
- src/features/   Feature modules (onboarding, workout, learn, coach, progress)
- src/db/         SQLite schema, sync logic
- src/i18n/       Translations (en, zu, xh, af, st)
- src/theme/      Design tokens (single source of truth)
- supabase/       Migrations, seed, edge functions

## Seed data
- supabase/seed/exercises.seed.json holds the 40 starter exercises.
  Match the exercises table to its fields and resolve easier_variation /
  harder_variation slugs into foreign keys.

## Non-negotiable rules
- Strict TypeScript, no `any`. Validate all external data with Zod.
- Secrets never ship in the app. Provide .env.example.
- RLS on every user table; users only see their own rows.
- Offline-first: workouts must start, run and log with no internet.
- Must run smoothly on low-end Android (2–3 GB RAM). Test performance.
- Camera frames and video NEVER leave the device.
- All user-facing strings go through i18n. No hardcoded text.
- Accessibility: large tap targets (48dp+), screen reader labels, high contrast.

## Safety rules
- Onboarding requires a PAR-Q style health screen, a "not medical advice"
  disclaimer, and POPIA consent before any health data is stored.
- A "This hurts" button is always visible in the workout player. Tapping it
  stops the exercise, offers a safer swap, and suggests seeing a physio or doctor.
- AI coach gives general exercise guidance only. It never diagnoses, and it
  refers users to a professional for pain, injury, dizziness or medical
  conditions. No calorie targets or extreme diet advice.

## Training engine rules (src/engine)
- Pure functions with unit tests for every rule.
- Double progression: when all sets hit the top of the rep range at RPE ≤ 8,
  increase load (upper body +2.5 kg, lower body +5 kg) or, for bodyweight,
  progress to the harder variation.
- Missed target reps 2 sessions in a row: hold the load. 3 in a row: reduce 10%.
- Readiness check-in (sleep, soreness, energy, 1–5 each): low score cuts
  volume by ~30% and swaps high-impact moves for lower-impact ones.
- Auto-deload every 5th week or when performance drops across 2+ lifts.
- Every plan change records a plain-language reason the user can read.

## Workflow
- Always plan first, then wait for approval before writing code.
- Work one phase at a time. At the end of each phase: run tests, run the
  typecheck, list what was built, how to run it, and what I should test.
- Commit in small, clearly named commits.
- If something in these rules seems wrong, ask me instead of guessing.
