# Integris Scholarly Publications Platform

A multi-journal publishing platform for **Integris Scholarly Publications Limited**. It provides a publisher directory, per-journal public sites, an admin CMS, and an OJS-inspired manuscript workflow (submission → review/decision → production → publication).

Built with Next.js (App Router, TypeScript), Prisma, and SQLite for local development (configurable via `DATABASE_URL`).

## What’s included

- Publisher directory (`/`) with featured journals, subjects, catalogue, latest articles, calls for papers, and CMS-managed content.
- Journal sites (`/journals/[slug]` and subdomain routing) with home, about/scope/editorial/policies/authors, current issue, archives, articles, contact, and manuscript submission.
- Author workflow: account creation/sign-in, manuscript submission (file + metadata), author dashboard, revision upload, payment page, and status notifications.
- Editorial/admin workflow: journal/publisher CMS, navigation/pages/blocks, team/editorial board, issues/sections/articles, submission management (assignment, review rounds, decisions, comments, production files/metadata), APC/payment tracking, publish or schedule.
- Publishing: scheduled publication release endpoint (`/api/cron/publish-scheduled`, secret-protected) that makes due articles live and sends notifications.
- Storage: local disk by default; S3-compatible object storage supported via env config.

## Local setup

```bash
npm install
Copy-Item .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000.

### Seeded admin (local)

- Email: `admin@rjp.local` (or `SEED_ADMIN_EMAIL`)
- Password: `ChangeMe123!` (or `SEED_ADMIN_PASSWORD`)

Change these for any shared/production environment.

## Key scripts

```bash
npm run dev          # start dev server
npm run lint         # eslint
npm run typecheck    # next typegen + tsc --noEmit
npm run test         # node/tsx tests
npm run build        # production build
npm run start        # run production build
npm run db:migrate   # prisma migrate dev
npm run db:seed      # seed publisher/journals/admin
npm run db:studio    # prisma studio
```

## Environment / deployment notes

- Copy `.env.example` and set real values. Required in practice: `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, mail (`SMTP_*`), and `CRON_SECRET`.
- Payments (optional per journal/APC): Flutterwave/Paystack/PayPal keys + webhook secrets.
- File storage: defaults to local (`private/uploads/`). For production use S3-compatible storage (`STORAGE_DRIVER=s3` and `S3_*` values).
- Subdomains: middleware rewrites `<journal-subdomain>.<host>` to `/journals/[slug]`. Configure wildcard DNS/TLS and point journal subdomains at the app; root host serves the publisher directory.
- Scheduled publishing: configure a cron to call `GET/POST /api/cron/publish-scheduled` with `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret`). `vercel.json` includes a 5-minute Vercel cron config.
- Database: schema is currently SQLite (`prisma/schema.prisma`). Use SQLite for local/dev; for production MySQL, switch the Prisma datasource/provider and run migrations in that environment before deploy.

## Project map

```text
src/app/                 App Router pages (publisher, journals, admin, author, reviewer, APIs)
src/components/          UI components (journal, directory, admin, author)
src/lib/                 Auth, DB, actions, queries, storage, payments, publishing, email
prisma/schema.prisma     Data model
prisma/seed.ts           Seed data (publisher, 8 journals, admin)
prisma/migrations/       Prisma migrations
public/                  Static assets
prototype/               Original static design prototypes/reference
```
