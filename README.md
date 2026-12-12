# Integris Scholarly Publications Platform

A multi-journal publishing platform for **Integris Scholarly Publications Limited**. It provides a publisher directory, per-journal public sites, an admin CMS, and an OJS-inspired manuscript workflow (submission -> review/decision -> production -> publication).

Built with Next.js (App Router, TypeScript), Prisma, and MySQL.

## What's included

- Publisher directory (`/`) with featured journals, subjects, catalogue, latest articles, calls for papers, and CMS-managed content.
- Journal sites (`/journals/[slug]` and subdomain routing) with home, about/scope/editorial/policies/authors, current issue, archives, articles, contact, and manuscript submission.
- Author workflow: account creation/sign-in, manuscript submission (file + metadata), author dashboard, revision upload, payment page, and status notifications.
- Editorial/admin workflow: journal/publisher CMS, navigation/pages/blocks, team/editorial board, issues/sections/articles, submission management (assignment, review rounds, decisions, comments, production files/metadata), APC/payment tracking, publish or schedule.
- Publishing: scheduled publication release endpoint (`/api/cron/publish-scheduled`, secret-protected) that makes due articles live and sends notifications.
- Storage: local disk by default; S3-compatible object storage supported via env config.

## Local setup (MySQL)

```bash
npm install
Copy-Item .env.example .env
# set DATABASE_URL in .env to your MySQL connection string
npm run db:migrate:deploy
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
npm run dev               # start dev server
npm run lint              # eslint
npm run typecheck         # next typegen + tsc --noEmit
npm run test              # node/tsx tests
npm run build             # production build
npm run start             # run production build
npm run db:migrate        # create/apply migration in dev
npm run db:migrate:deploy # apply migrations in production/CI
npm run db:seed           # seed publisher/journals/admin (fresh DB)
npm run db:import         # import prisma/data-export.json into the DB
   npm run media:restore     # restore bundled media into private/uploads (if missing)
npm run db:export         # export current DB to prisma/data-export.json
npm run db:studio         # prisma studio
```

## Deploy to Hostinger (Git + MySQL)

1. **Create a MySQL database** in Hostinger hPanel (Databases -> MySQL). Note the host, database name, username, and password.
2. **Set environment variables** (hPanel / Node.js app settings, or a server `.env` - never commit `.env`):
   - `DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DATABASE_NAME"`
   - `NEXT_PUBLIC_SITE_URL="https://yourdomain.com"` (and `APP_URL` if used)
   - `CRON_SECRET` - a long random secret
   - `SMTP_*` values for real email
   - Payment keys/webhook secrets only if you enable payments
   - `STORAGE_DRIVER`/`S3_*` if you use object storage (recommended; local `private/uploads/` is not durable on many hosts)
3. **Deploy the code** via Git (Hostinger Git deployment). On the server run:
   ```bash
   npm ci
   npx prisma generate
   npm run db:migrate:deploy
   npm run build
   npm run start
   ```
   If a migration fails with `P3009` (failed migration recorded), inspect/fix the DB then resolve it:
   ```bash
   npx prisma migrate resolve --applied 20260512000000_mysql_init
   # or: npx prisma migrate resolve --rolled-back 20260512000000_mysql_init
   npm run db:migrate:deploy
   ```
   Run migrations as a separate deploy/SSH step (not during build) so a DB issue does not block app builds.
4. **Load data (once, after migrations, on an empty DB):**
   - Fresh install: `npm run db:seed` (creates publisher, 8 journals, admin user).
   - Existing content: `npm run db:import` (imports `prisma/data-export.json` snapshot). Review/rotate seeded passwords after import.
5. **Subdomains:** point your root domain and wildcard `*.yourdomain.com` at the app and enable wildcard TLS. The middleware rewrites `<journal-subdomain>.<host>` to the matching journal.
6. **Scheduled publishing cron:** call `GET/POST https://yourdomain.com/api/cron/publish-scheduled` every 5 minutes with header `Authorization: Bearer $CRON_SECRET` (Hostinger cron / external cron). `vercel.json` is provided for Vercel-style cron.

### Notes

- `prisma/data-export.json` is a snapshot of current content (publisher, journals, pages/navigation, users, sample articles). Sessions/notifications/audit logs are excluded.
- private/uploads/ holds local files and is git-ignored; use S3-compatible storage for durable production uploads.
- public/media-seed/ contains bundled seed media. Run 
pm run media:restore after deploy/import when using local storage; /api/media/* also falls back to this bundle when a file is missing.
- `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` control the seeded admin account.

## Project map

```text
src/app/                 App Router pages (publisher, journals, admin, author, reviewer, APIs)
src/components/          UI components (journal, directory, admin, author)
src/lib/                 Auth, DB, actions, queries, storage, payments, publishing, email
prisma/schema.prisma     Data model (MySQL)
prisma/seed.ts           Seed data (publisher, 8 journals, admin)
prisma/import-data.ts    Import prisma/data-export.json into DB
prisma/export-data.ts    Export DB to prisma/data-export.json
prisma/migrations/       Prisma migrations (MySQL baseline)
public/                  Static assets
prototype/               Original static design prototypes/reference
```


