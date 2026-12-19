# System Architecture

## Overview
This platform is built as a TypeScript monorepo managed with **pnpm workspaces**:

- `apps/web` — Next.js App Router frontend (React, TypeScript, Tailwind CSS, shadcn/ui primitives, Redux Toolkit, TanStack Query, React Hook Form, Zod, Recharts, Lucide React).
- `apps/api` — Express.js REST API backend (TypeScript, Prisma ORM, MySQL 8+ / MariaDB 10.4+, Zod validation, Helmet, CORS allowlist, Rate Limiting, Swagger/OpenAPI).
- `packages/shared` (`@lms/shared`) — Shared TypeScript types, Zod validation schemas, RBAC constants, and API response envelopes.

## Architectural Boundaries
1. **Strict Separation of Frontend and Backend**: `apps/web` never imports `@prisma/client` or touches MySQL directly. All data flows through versioned REST endpoints (`/api/v1/*`).
2. **Layered Backend Architecture**:
   - `routes/` → Route registration and OpenAPI JSDoc annotations
   - `middleware/` → Security headers, CORS, rate limits, Zod validation, centralized error handling
   - `controllers/` → HTTP request/response handling
   - `services/` → Domain & business rules
   - `repositories/` → Prisma queries and database transactions
3. **Database-Driven CMS & Settings**: Site branding, navigation menus, homepage blocks, SEO metadata, courses, test series, SMTP credentials, and payment gateway configs live in MySQL. Sensitive credentials are encrypted at rest via AES-256-GCM (`src/utils/crypto.ts`).
4. **Queue Abstraction**: `src/jobs/queue.ts` provides a local asynchronous dispatcher for development without requiring Redis, structured so BullMQ + `REDIS_URL` can be plugged in for multi-instance production deployments.
