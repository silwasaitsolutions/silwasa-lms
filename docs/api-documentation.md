# API Documentation

Interactive Swagger/OpenAPI documentation is served by `@lms/api` at:
- UI: `GET /api/docs`
- OpenAPI JSON: `GET /api/docs.json`

## Phase 1–9 Endpoints (`/api/v1`)

### System & Public
- `GET /api/v1/health`, `/public/site-config`, `/public/pages/:slug`, `/public/sitemap-urls`, `POST /public/contact`
- `GET /api/v1/public/categories`, `/public/courses`, `/public/courses/:slug`
- `GET /api/v1/public/test-series`, `/public/test-series/:slug`, `/public/practice-tests`
- `GET /api/v1/public/leaderboards` — Overall, test-wise, weekly, and monthly leaderboards (privacy-safe display names, tie-broken by score + time)
- `GET /api/v1/public/payment-gateways` — Enabled payment gateways (`provider`, `isLiveMode`, `displayOrder`; secrets excluded)
- `GET /api/v1/public/certificates/verify/:certificateNumber` — Publicly verify certificate authenticity by unique certificate ID

### Webhooks (`/api/v1/webhooks`)
- `POST /api/v1/webhooks/payments/payu-return` — Handles PayU browser `surl`/`furl` POST callback and 303-redirects signed fields to `/checkout/status`
- `POST /api/v1/webhooks/payments/:provider` — Gateway webhook receiver (`RAZORPAY`, `PHONEPE`, `CASHFREE`, `PAYU`) with `rawBody` HMAC/checksum signature verification and `PaymentWebhookEvent` `[provider, eventId]` idempotency

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register`, `verify-email`, `resend-verification`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`
- `GET /api/v1/auth/me`, `POST /api/v1/auth/change-password`, `GET/DELETE /api/v1/auth/sessions`

### Student Learning & Examination Engine (`/api/v1/student`)
Protected by `authenticate` and `requireCsrf` (mutations):
- Courses: `GET /student/courses`, `POST /student/courses/:courseId/enroll`, `GET /student/courses/:slug/learn`, `POST /student/courses/:courseId/lessons/:lessonId/progress`
- Test Series & Exams:
  - `GET /api/v1/student/test-series`, `POST /api/v1/student/test-series/:id/enroll`
  - `GET /api/v1/student/exams/attempts` — Student attempt history & published scores
  - `POST /api/v1/student/tests/:testId/start` — Start or resume active attempt (`serverDeadline` restored; never leaks `correctAnswer` or `isCorrect`)
  - `GET /api/v1/student/exams/attempts/:attemptId` — Restore active attempt state (auto-submits if expired)
  - `PATCH /api/v1/student/exams/attempts/:attemptId/answer` — Autosave answer/review flag (enforces `serverDeadline` & `allowAnswerChange`)
  - `POST /api/v1/student/exams/attempts/:attemptId/submit` — Idempotent server-side evaluation, negative marking, subject/topic breakdown, and ranking
  - `GET /api/v1/student/exams/attempts/:attemptId/result` — Result & question-wise explanations (hidden if scheduled for future publication)
- Checkout & Orders:
  - `GET /api/v1/student/checkout/quote` — Authoritative server-calculated product price, tax, and currency quote
  - `POST /api/v1/student/checkout/coupons/validate` — Validates coupon applicability, dates, min order, max discount, global/per-student caps
  - `POST /api/v1/student/checkout/orders` — Creates `PENDING` order & `OrderItem` using DB pricing and coupon rules
  - `POST /api/v1/student/checkout/orders/:orderId/initiate` — Initiates payment via `RAZORPAY`, `PHONEPE`, `CASHFREE`, or `PAYU` adapter
  - `POST /api/v1/student/checkout/payments/:paymentId/verify` — Verifies client return/signature against gateway & server order amount/currency before atomic enrollment fulfillment
  - `POST /api/v1/student/checkout/payments/:paymentId/fail` — Records cancelled or failed payment attempt without enrolling
  - `GET /api/v1/student/orders`, `GET /api/v1/student/orders/:orderId` — Student order, payment, and refund history
- Student Dashboard, Profile, Assignments & Certificates:
  - `GET /api/v1/student/overview` — Enrolled course progress, test series & attempt metrics, average/best score, Recharts score trends, upcoming exams, and recent notifications
  - `GET/PATCH /api/v1/student/profile` — Read and update student account & academic profile (`fullName`, `phone`, `classGrade`, `academicSession`, `board`, `schoolName`, `city`, `state`, `displayName`)
  - `GET /api/v1/student/assignments`, `POST /api/v1/student/assignments/:assignmentId/submit` — Enrolled course assignment list and ungraded submission upsert
  - `GET /api/v1/student/certificates`, `POST /api/v1/student/courses/:courseId/certificate` — Issued certificates + eligible 100%-completed courses & certificate claim

### Authenticated Notifications (`/api/v1/notifications`)
- `GET /api/v1/notifications` — List user's database-backed notifications (`unreadOnly` filter supported) and `unreadCount`
- `PATCH /api/v1/notifications/:id/read` — Mark single notification read
- `POST /api/v1/notifications/read-all` — Mark all unread notifications read

### Admin Dashboard, CMS, Courses, Question Bank & Exams (`/api/v1/admin`)
Protected by `authenticate`, `requireCsrf` (mutations), and module permissions:
- `GET /api/v1/admin/dashboard/overview`
- Users & RBAC: `/admin/users`, `/admin/roles`, `/admin/permissions`
- CMS: `/admin/pages`, `/admin/menus`, `/admin/media`, `/admin/settings`
- Taxonomy & Instructors: `/admin/categories`, `/admin/subjects`, `/admin/topics`, `/admin/instructors`
- Courses: `/admin/courses`, `/admin/modules`, `/admin/lessons`, `/admin/resources`
- Question Bank: `/admin/questions`, `POST /admin/questions/import-csv`, `GET /admin/questions/export-csv`
- Test Series & Tests: `/admin/test-series`, `/admin/tests`, `/admin/tests/:testId/sections`, `/admin/tests/:testId/questions`
- Payments, Coupons & Refunds:
  - `GET /api/v1/admin/payment-gateways`, `PATCH /api/v1/admin/payment-gateways/:provider` — AES-256-GCM encrypted gateway settings (secrets masked)
  - `GET/POST /api/v1/admin/coupons`, `PATCH/DELETE /api/v1/admin/coupons/:id` — Coupon & discount CRUD
  - `GET /api/v1/admin/orders` — Paginated & filterable order/transaction ledger
  - `POST /api/v1/admin/payments/:paymentId/refund` — Partial or full refund via gateway adapter with optional enrollment revocation
  - `POST /api/v1/admin/payments/:paymentId/reconcile` — Reconciles pending payment status directly with gateway API
- SMTP, Email Templates, Queue Logs & Notifications (`EMAIL_MANAGE`):
  - `GET/PUT /api/v1/admin/email-config`, `POST /api/v1/admin/email-config/test` — Encrypted SMTP config (Gmail, Brevo, SendGrid, Custom) + live `nodemailer` handshake/delivery verification
  - `GET/POST /api/v1/admin/email-templates`, `PATCH /api/v1/admin/email-templates/:id` — Manage dynamic `{{placeholder}}` HTML/text templates
  - `GET /api/v1/admin/email-logs`, `POST /api/v1/admin/email-logs/:id/retry` — Inspect queue deliveries and manually retry failed emails
  - `GET/POST /api/v1/admin/notifications`, `DELETE /api/v1/admin/notifications/:id` — Broadcast student announcements and manage notification records
- Reports, Audit Logs, Assignments & Certificates (`REPORTS_VIEW`, `AUDIT_LOGS_VIEW`, `COURSES_MANAGE`, `CERTIFICATES_MANAGE`):
  - `GET /api/v1/admin/reports`, `GET /api/v1/admin/reports/export?type=...&format=csv|xlsx|pdf` — Date-filtered analytics & binary file exports (scoped for Instructors)
  - `GET /api/v1/admin/audit-logs` — Searchable & filterable audit event ledger
  - `GET/POST/PATCH/DELETE /api/v1/admin/assignments`, `GET /api/v1/admin/assignments/:id/submissions`, `PATCH /api/v1/admin/assignments/submissions/:submissionId/grade` — Course assignment & grading endpoints (instructor-scoped)
  - `GET/POST/PATCH /api/v1/admin/certificates/templates`, `GET /api/v1/admin/certificates`, `POST /api/v1/admin/certificates/issue`, `DELETE /api/v1/admin/certificates/:id` — Certificate templates & certificate issuance/revocation

## Response Envelope
- Success: `{ "success": true, "data": ..., "meta"?: ..., "requestId": "..." }`
- Error: `{ "success": false, "message": "...", "code": "...", "details"?: ..., "requestId": "..." }`
