# QUEUELESS — Skip the line. Not your time.

Intelligent Real-Time Queue Management & Predictive Analytics Platform built with React, TypeScript, Tailwind CSS, Express, Recharts, and Supabase (Authentication, PostgreSQL, Row Level Security, and Realtime).

## Core Capabilities

- **Marketing Landing Page**: Hero preview dashboard, demonstration telemetry, workflow steps, sector solutions, AI intelligence overview, and documentation modals.
- **Multi-Role Authentication (Supabase Auth)**:
  - **Email & Password** sign-in, sign-up (Customer / Organization Admin / Staff Member), email confirmation resend, and password recovery reset flow.
  - **Google OAuth** via Supabase Auth (`signInWithOAuth`).
  - **Interactive Demonstration Sandbox**: Instant role switcher for **Customer**, **Organization Admin**, **Staff Member**, and **Platform Administrator**, strictly isolated from production PostgreSQL data.
- **Role-Based Dashboards**:
  - **Customer Portal**: Search participating organizations by category/city, join queues via row-locked PostgreSQL RPC (`join_queue_tx`), track live queue progress via Supabase Realtime, and present QR check-in passes.
  - **Organization Admin Console**: Live queue table with Call Next (`call_next_token_tx`), Serve, Complete, Skip (with reason), Transfer, Cancel (`update_token_status_tx`), QR check-in scanner, staff performance metrics derived from service events, and hourly arrival charts.
  - **Staff Counter Workspace**: Counter-scoped view for calling next tokens, starting/completing service, marking absences, and scanning QR passes.
  - **AI Waiting-Time Prediction Engine** (`src/prediction/engine.ts` + `POST /api/predict`): Transparent baseline formula `(customersAhead * avgServiceDuration) / activeCounters` calibrated with historical Exponential Moving Average (EMA) completions, time-of-day load multipliers, Z-score anomaly detection, and real Mean Absolute Error (MAE) reporting.

## Database & Security Architecture

- `supabase/migrations/001_queueless_schema.sql`: Complete idempotent PostgreSQL migration including tables, PII isolation (`user_private_info`), role-escalation guard triggers, `FOR UPDATE` / `FOR UPDATE SKIP LOCKED` transactional RPCs, Row Level Security (RLS) policies, and `supabase_realtime` publication setup.
- `server.ts`: Express server hosting Vite in development, static `dist/` in production, `GET /api/config/supabase` (public URL & publishable key only), `POST /api/predict`, and `/api/demo/*`.

## Environment Variables

See `.env.example`:
- `SUPABASE_URL`: Your Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Your Supabase publishable (`anon`) client key.
- `GEMINI_API_KEY`: Optional Gemini API key if enabling LLM extensions.
- `APP_URL`: Hosted application URL.
- `PYTHON_PREDICTOR_URL`: Optional URL for an external Python/Scikit-learn wait-time prediction microservice.

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000.
- `npm run build` — Build frontend bundle to `dist/`.
- `npm run lint` — Run TypeScript type check (`tsc --noEmit`).
