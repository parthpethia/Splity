# Split Parth

**Created by Parth Pethia**

Split Parth is a minimalist web and Android application to share expenses with friends and family — no ads, no account required.

## Features

- Create expense groups and share them via link or QR code
- Track expenses, uneven splits (shares, percentages, amounts), and multi-currency conversion
- View group balances and simplified reimbursements
- Recurring expenses and category breakdown statistics
- Scan receipts and auto-suggest categories (optional OpenAI integration)
- Attach expense receipt images (optional S3 storage)
- Progressive Web App (PWA) with offline fallback
- Native Android app powered by Capacitor (`com.parthpethia.splitparth`)

## Tech Stack

- **Website & API**: Next.js (App Router), React, Tailwind CSS, shadcn/UI, tRPC, Prisma, Supabase (Auth & PostgreSQL)
- **Android App**: Capacitor Android (`android/`)

## Supabase & Website Setup

1. Install dependencies:
   ```bash
   npm install --ignore-scripts
   npx prisma generate
   ```
2. Configure environment variables:
   - Copy `.env.example` to `.env` (or `.env.local` for `NEXT_PUBLIC_SUPABASE_*`).
   - Set `POSTGRES_PRISMA_URL` and `POSTGRES_URL_NON_POOLING` from your Supabase project (**Settings → Database**).
   - Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from **Settings → API Keys**.
3. Apply database migrations:
   ```bash
   npx prisma migrate deploy
   ```
   Also run `supabase/migrations/20261208000000_auth_profiles.sql` in your Supabase SQL Editor (or via `supabase db push`) to create the `public.profiles` table and RLS policies.
4. Configure Supabase Auth URL settings (**Authentication → URL Configuration**):
   - Add `http://localhost:3000/auth/callback` and `http://10.0.2.2:3000/auth/callback` (plus your production domain `/auth/callback`) to **Redirect URLs**.
5. Start the development server:
   ```bash
   npm run dev
   ```
   Or build and run for production:
   ```bash
   npm run build
   npm run start
   ```

## Protected Routes & Auth Flow

- **Public routes**: `/`, `/login`, `/signup`, `/auth/callback`, `/auth/confirm`, `/auth/signout`, `/auth/error`, `/api/health/*`, `/api/cron/*`.
- **Protected routes**: `/groups`, `/groups/*`, `/account`, `/api/trpc/*`, `/api/s3-upload`, and CSV/JSON export endpoints — enforced in [src/proxy.ts](./src/proxy.ts), [src/app/groups/layout.tsx](./src/app/groups/layout.tsx), [src/trpc/init.ts](./src/trpc/init.ts) (`protectedProcedure`), and API route handlers.

## Android App Setup

The native Android project lives in [`android/`](./android) and wraps the Split Parth web application using Capacitor.

- **Local Development (Android Emulator)**:
  By default, `capacitor.config.ts` points to `http://10.0.2.2:3000` (the Android Emulator's host alias for `localhost:3000`). Start the Next.js server (`npm run dev` or `npm run start`), then sync and build:
  ```bash
  npm run android:sync
  npm run android:apk
  ```
- **Production Website URL**:
  Set `CAPACITOR_SERVER_URL` to your deployed HTTPS URL before syncing/building:
  ```bash
  CAPACITOR_SERVER_URL=https://your-domain.com npm run android:apk
  ```
- **Open in Android Studio**:
  ```bash
  npm run android:open
  ```

---

© 2026 Parth Pethia. All rights reserved.
