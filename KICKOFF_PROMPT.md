Read CLAUDE.md first. We're building Sibrix Fit, a fitness coaching app that teaches individuals how to train and adapts to them. I want it to feel world-class, like Apple Fitness+ polish, Fitbod-level adaptive training and Duolingo-level motivation, but built for South Africa.

Create a detailed build plan covering every phase below: folder structure, database tables, screens, key libraries, risks, and how you'll test each part. Don't write code until I approve the plan.

PHASE 1 — Foundation
- Project setup per CLAUDE.md, design system (dark-first, energetic accent colour, smooth Reanimated transitions, haptics)
- Supabase migrations with RLS: profiles, exercises, exercise_variations, programmes, programme_workouts, programme_workout_exercises, lessons, skill_nodes, user_skill_progress, readiness_checkins, workout_logs, set_logs, body_stats, coach_messages, push_tokens
- Onboarding: goal, level, equipment, days/week, session length, injuries or limits, preferred language, health screen, disclaimer, POPIA consent
- Exercise library with search and filters, each exercise has video, steps, form cues, common mistakes, muscles worked, easier/harder variations
- Offline SQLite cache + sync, low-data mode (thumbnails only, download videos on Wi-Fi)
- i18n scaffold with English complete and placeholders for zu, xh, af, st
- Seed: use supabase/seed/exercises.seed.json (40 exercises), plus 4 programmes (Beginner Home, Beginner Gym, Intermediate Strength, Busy Parent 20-min) and 10 lessons

PHASE 2 — Adaptive training engine + workout player
- Implement src/engine per the rules in CLAUDE.md, fully unit tested
- Daily readiness check-in (10 seconds, three sliders) that adjusts today's session
- Workout player: one move at a time, video loop, rep/set logging, RPE picker, rest timer, swap button, "This hurts" button, works fully offline
- Hands-free voice coach using expo-speech: countdowns, rep cues, rest prompts, form reminders
- Session summary showing what improved and why the next session will change

PHASE 3 — Teach + motivate
- Skill tree: each move has mastery levels; meeting a target (e.g. 3x10 clean reps) unlocks the next variation, with a celebration animation
- Learn section: 2-minute micro-lessons linked to the moves the user is doing, with a quick quiz
- Progress: streaks (with one "rest day freeze" per week), personal bests, volume charts, body weight chart, monthly recap screen
- AI coach chat via Edge Function (claude-sonnet-5-5): gets the user's profile, recent sessions and engine change log; explains plan changes, answers technique questions, suggests swaps; follows the safety rules; rate-limited per user

PHASE 4 — Camera form coach (beta, behind a feature flag)
- On-device MediaPipe pose detection via vision-camera frame processors
- Rep counting and form checks using joint angles for 5 moves: squat, push-up, lunge, glute bridge, plank
- Live skeleton overlay plus voice cues ("go deeper", "keep your back straight")
- Auto-detect weak devices and fall back to manual logging; nothing is recorded or uploaded

PHASE 5 — Ecosystem + launch
- Apple HealthKit and Android Health Connect: read steps, heart rate and sleep to feed the readiness score; write completed workouts
- Push reminders on chosen days, and a home screen widget showing today's workout and streak
- RevenueCat subscriptions in ZAR: free tier (library, 1 programme, learn) and Pro (adaptive engine, AI coach, form coach)
- Account deletion with full data wipe, privacy policy screen
- EAS build profiles for Play Store and App Store

After I approve the plan, start Phase 1 only and stop when it's done.
