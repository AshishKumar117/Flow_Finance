# FlowFinance

A multi-user, multi-currency personal finance dashboard built with Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma, NextAuth and Recharts.

Track income, control spending, set budgets, plan savings goals, automate recurring transactions and export PDF/CSV reports — all in one privacy-first app.

## About

FlowFinance is a **multi-user, multi-currency personal finance SaaS** that gives you a complete picture of your money in one place. Every user gets their own secure workspace with accounts, transactions, budgets, savings goals, recurring automation and exportable PDF/CSV reports — fully isolated from other users.

It is designed to replace the usual tangle of spreadsheets and banking apps with a single, fast dashboard: connect your accounts (bank, cash, card, wallet, investment), log spending in any currency, and let FlowFinance convert, aggregate and forecast everything into your base currency automatically.

- **Live demo:** https://flowfinance-rho.vercel.app
- **Demo login:** `demo@flowfinance.app` / `demo1234`

## Features

- **Dashboard** — net worth, cash flow, spending by category, budget health, upcoming recurring, recent activity
- **Transactions** — filter, sort, search and paginate; CSV import wizard and CSV export; category management
- **Accounts** — bank, cash, card, wallet and investment accounts across currencies; edit, archive, delete
- **Budgets** — per-category limits with on-track / near-limit / over-budget states, consolidated in your base currency
- **Goals** — savings goals with contributions, progress bars and projected completion dates
- **Recurring transactions** — auto-generate salary/subscriptions on schedule, optionally held for review
- **Reports** — PDF summary and CSV export for any date range, account or category
- **Onboarding wizard**, multi-currency exchange rates, light/dark theme, mobile-optimized navigation

## Tech stack

| Area      | Choice                                        |
| --------- | --------------------------------------------- |
| Framework | Next.js 14 (App Router, RSC + client islands) |
| Language  | TypeScript                                    |
| Styling   | Tailwind CSS                                  |
| Database  | Prisma + SQLite (dev) / PostgreSQL (prod)     |
| Auth      | NextAuth v5 (credentials + Google OAuth)      |
| Forms     | react-hook-form + Zod                         |
| Charts    | Recharts                                      |
| State     | Zustand                                       |
| PDF       | @react-pdf/renderer                           |

Money is stored as **integer cents** everywhere — no floating-point math in financial code.

## Getting started

Prerequisites: Node.js 18+ (tested with 24), npm.

```bash
npm install
cp .env.example .env          # adjust DATABASE_URL if needed
npm run db:push               # create schema
npm run db:seed               # demo data (optional)
npm run dev                   # http://localhost:3000
```

Demo login: **demo@flowfinance.app** / **demo1234**

### Scripts

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run db:push` — apply Prisma schema to database
- `npm run db:seed` — seed demo data (re-runnable)
- `npm run db:generate` — regenerate Prisma client
- `npm run typecheck` — `tsc --noEmit`

## Environment variables

See `.env.example`:

- `DATABASE_URL` — connection string (`file:./dev.db` for SQLite, `postgres://...` for prod)
- `AUTH_SECRET` — NextAuth secret (`openssl rand -base64 32`)
- `AUTH_URL` — canonical app URL
- `AUTH_TRUST_HOST` — set to `true` when not on Vercel
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional Google OAuth (credentials login works without them)
- `CRON_SECRET` — optional bearer token for `/api/recurring/run`

## Recurring automation

`/api/recurring/run` posts all due recurring transactions. In production it is triggered nightly at 03:00 UTC by the Vercel Cron job defined in `vercel.json`. You can also hit it manually (it respects `CRON_SECRET` / the Vercel cron header) or press **Run due now** in the Recurring page.

## Deploying

```bash
vercel            # deploy preview
vercel --prod     # deploy production
```

Create the cron job (Vercel dashboard → project → Settings → Cron Jobs, schedule `0 3 * * *` → `/api/recurring/run`) and set `DATABASE_URL` to a PostgreSQL database (the schema is Postgres-compatible). Seed the production database with `npm run db:seed` using the production `DATABASE_URL`.

## Project structure

```
prisma/schema.prisma        Database schema (SQLite + Postgres compatible)
src/app/(app)/              Authenticated dashboard routes
src/app/(auth)/             Login / signup
src/app/(onboarding)/       First-run setup wizard
src/app/api/                Route handlers (REST + PDF/CSV + auth + cron)
src/components/             UI kit, layout, per-feature views
src/lib/                    Auth, Prisma client, money helpers, validation, report PDF
src/store/                  Zustand stores
```
