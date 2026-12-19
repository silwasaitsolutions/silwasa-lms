# LMS & Online Examination Platform

A database-driven, customizable Learning Management System (LMS), Online Test Series, and CMS platform built with Next.js App Router, Express.js, TypeScript, Prisma ORM, and MySQL.

## Workspace Structure
- `apps/web` — Public Website, Student Dashboard (`/student/dashboard`), and Super Admin Dashboard (`/admin`)
- `apps/api` — Modular Express.js REST API + Prisma ORM + Swagger OpenAPI
- `packages/shared` — Shared TypeScript types, Zod schemas, and RBAC constants
- `docs/` — Architecture, Database Schema, API Documentation, and Deployment guides

## Quick Commands
- `pnpm install` — Install workspace dependencies
- `pnpm dev` — Run shared watcher, API, and Web in parallel
- `pnpm dev:web` — Run Next.js frontend only
- `pnpm dev:api` — Run Express API only
- `pnpm build` — Build shared package, API, and Next.js frontend
- `pnpm typecheck` — Run TypeScript typechecking across all workspaces
- `pnpm lint` — Run ESLint across all workspaces
- `pnpm test` — Run Vitest unit and integration tests
- `pnpm test:e2e` — Run Playwright browser tests
- `pnpm db:generate` — Generate Prisma Client
- `pnpm db:migrate` — Run Prisma migrations
- `pnpm db:seed` — Seed roles, permissions, initial Super Admin, settings, menus, and pages

See [PHASE_STATUS.md](./PHASE_STATUS.md) for current phase progress and [docs/deployment.md](./docs/deployment.md) for setup details.
