# Local Development & Production Deployment Guide

## 1. Prerequisites

- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9.0.0` (`corepack enable` or `npm install -g pnpm`)
- **MySQL 8+** or **MariaDB 10.4+** (local MySQL installation or managed Hostinger / cloud MySQL — Docker is not required)

---

## 2. Local Development Setup (Without Docker)

1. **Install dependencies**
   ```bash
   pnpm install
   ```
2. **Create MySQL database**
   ```sql
   CREATE DATABASE lms_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. **Configure environment variables**
   Copy `.env.example` to `.env` at the repository root and in `apps/api/.env`.
   Generate strong production-grade secrets (`32+` chars and `64` hex chars for `ENCRYPTION_KEY`):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   > Never commit `.env` or real credentials to Git.
4. **Generate Prisma client, run migrations, and seed initial data**
   ```bash
   pnpm db:generate
   pnpm db:migrate -- --name init
   pnpm db:seed
   ```
5. **Start both servers concurrently**
   ```bash
   pnpm dev
   ```
   - Frontend (`@lms/web`): `http://localhost:3000`
   - Backend API (`@lms/api`): `http://localhost:4000`
   - Swagger/OpenAPI Docs: `http://localhost:4000/api/docs`

---

## 3. Quality & Automated Test Commands

```bash
pnpm typecheck   # TypeScript verification across shared, api, and web
pnpm lint        # ESLint checks across all packages
pnpm test        # Vitest unit & integration suites
pnpm build       # Production build (tsup + tsc + next build)
pnpm test:e2e    # Playwright Chromium browser test suite
```

---

## 4. Production Deployment Guide

### A. Frontend on Vercel (`apps/web`)
1. Connect the repository in Vercel and set **Root Directory** to `apps/web` (with monorepo workspace build enabled: install command `pnpm install --frozen-lockfile` from root, build command `pnpm --filter @lms/shared build && pnpm --filter @lms/web build`).
2. Set environment variables:
   - `NEXT_PUBLIC_APP_URL=https://yourdomain.com`
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`

### B. Same-Domain Single-Server Deployment (e.g., Hostinger Node.js Web App)
You can run **both** the Next.js frontend (`apps/web`) and Express REST API (`apps/api`) on the **exact same domain**:
1. In Hostinger, configure your MySQL database and set environment variables (for example on `https://yourdomain.com`):
   - `NODE_ENV="production"`
   - `DATABASE_URL="mysql://..."`
   - `API_PORT="4000"`
   - `API_URL="https://yourdomain.com"`
   - `NEXT_PUBLIC_APP_URL="https://yourdomain.com"`
   - `NEXT_PUBLIC_API_URL="https://yourdomain.com/api/v1"`
   - `FRONTEND_URL="https://yourdomain.com"`
   - `CORS_ORIGINS="https://yourdomain.com"`
   - Strong random `SESSION_SECRET`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and 64-hex `ENCRYPTION_KEY`.
2. Build and start either from the repository root (`pnpm build` + `pnpm start` via `server.mjs`) or from `apps/web` (`apps/web/scripts/run-next.mjs`).
   - Next.js binds to Hostinger's `PORT` (`3000` locally) and proxies `/api/v1/*`, `/api/docs`, and `/uploads/*` to the internal Express API process (`127.0.0.1:${API_PORT}`) via Next.js rewrites while SSR requests use `API_INTERNAL_URL` over loopback.
   - To disable the embedded API launcher (when running `apps/api` separately via PM2/Docker), set `DISABLE_EMBEDDED_API="true"`.

### C. Separate Backend Deployment (`apps/api` on VPS / Separate Subdomain)
1. Provision MySQL 8+ (e.g., Hostinger Remote MySQL). If your managed MySQL user cannot create shadow databases dynamically, set `SHADOW_DATABASE_URL` in `.env` during `prisma migrate dev`, and use `prisma migrate deploy` in production!
2. Build packages:
   ```bash
   pnpm install --frozen-lockfile
   pnpm --filter @lms/shared build
   pnpm --filter @lms/api db:generate
   pnpm --filter @lms/api db:migrate:deploy
   pnpm --filter @lms/api build
   ```
3. Set production environment variables:
   - `NODE_ENV=production`
   - `API_URL=https://api.yourdomain.com`
   - `FRONTEND_URL=https://yourdomain.com`
   - `CORS_ORIGINS=https://yourdomain.com`
   - Strong random `SESSION_SECRET`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and 64-hex `ENCRYPTION_KEY`.
4. Start the API process via PM2 or systemd behind an HTTPS reverse proxy (Nginx/Hostinger):
   ```bash
   node apps/api/dist/server.js
   ```
5. Enable HTTP-only `Secure` cookies (automatically enabled when `NODE_ENV=production`).

---

## 5. MySQL Backup & Restore Guide

- **Backup (zero table locking on InnoDB):**
  ```bash
  mysqldump -h <HOST> -P 3306 -u <USER> -p --single-transaction --routines --triggers <DATABASE> > backup_$(date +%F).sql
  ```
- **Restore:**
  ```bash
  mysql -h <HOST> -P 3306 -u <USER> -p <DATABASE> < backup_2026-12-18.sql
  ```

---

## 6. SMTP, Payment Gateways & Storage Configuration

### SMTP Providers (`/admin/email`)
- **Gmail**: Host `smtp.gmail.com`, Port `587`, Encryption `TLS`. Use a 16-character Google App Password.
- **Brevo**: Host `smtp-relay.brevo.com`, Port `587`, Encryption `TLS`, SMTP key as password.
- **SendGrid**: Host `smtp.sendgrid.net`, Port `587`, Encryption `TLS`, Username `apikey`, API key as password.
- **Custom SMTP**: Any RFC-compliant relay (`TLS 587`, `SSL 465`, or `NONE 25`).
- Always verify live delivery using **Verify & Send Test Email** after saving credentials.

### Payment Gateways (`/admin/payment-gateways`)
Configure Test/Sandbox keys before enabling **Live Production Mode**, and register webhook callbacks in each merchant dashboard:
- **Razorpay**: `https://api.yourdomain.com/api/v1/webhooks/payments/RAZORPAY`
- **PhonePe**: `https://api.yourdomain.com/api/v1/webhooks/payments/PHONEPE`
- **Cashfree**: `https://api.yourdomain.com/api/v1/webhooks/payments/CASHFREE`
- **PayU**: `https://api.yourdomain.com/api/v1/webhooks/payments/PAYU`

### Media Storage
- Local development uses `STORAGE_PROVIDER="local"` and `LOCAL_UPLOAD_DIRECTORY="./uploads"` via `StorageProvider` (`apps/api/src/utils/storage.ts`).
- When moving to stateless/multi-instance cloud hosting (e.g., S3/R2), implement/configure the S3 `StorageProvider` adapter without changing controllers or database `Media` records.
