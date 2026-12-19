# Database Schema & Relationship Plan

Managed via Prisma ORM (`apps/api/prisma/schema.prisma`) targeting MySQL 8+ (and compatible with MariaDB 10.4+).

## Core Domain Groups & Relationships

1. **Identity & RBAC**:
   - `User` 1─1 `StudentProfile`, `User` 1─1 `InstructorProfile`
   - `User` M─N `Role` via `UserRole`
   - `Role` M─N `Permission` via `RolePermission`
   - `User` 1─N `Session`, `EmailVerificationToken`, `PasswordResetToken`
2. **Taxonomy**:
   - `Category` self-referencing hierarchy (`parentId` → `Category.id`) supporting `COURSE`, `TEST_SERIES`, `BLOG`, and `RESOURCE` targets
   - `Subject` 1─N `Topic`
3. **Courses & Curriculum**:
   - `Course` → `CourseModule` → `CourseLesson` → `LessonResource`
   - `CourseEnrollment` (unique `[userId, courseId]`) → `LessonProgress` (unique `[enrollmentId, lessonId]`)
   - `Course` → `Assignment` → `AssignmentSubmission`
4. **Test Series & Examination Engine**:
   - `TestSeries` → `Test` → `TestSection`
   - `Question` → `QuestionOption`, `QuestionTag` (`QuestionTagMap`)
   - `Test` M─N `Question` via `TestQuestion`
   - `TestAttempt` (server-authoritative `serverDeadline`) → `TestAttemptAnswer` → `TestResult`
5. **Commerce & Payments**:
   - `Order` → `OrderItem`, `Payment` → `Refund`
   - `Coupon` → `CouponUsage` (unique `[couponId, orderId]`)
   - `PaymentGatewayConfig` (encrypted credentials), `PaymentWebhookEvent` (unique `[provider, eventId]` for idempotency)
6. **Email, CMS, Notifications & Audit**:
   - `EmailConfiguration`, `EmailTemplate`, `EmailLog`, `Notification`
   - `Page` → `PageSection`, `Menu` → `MenuItem` (nested hierarchy), `Media`, `BlogCategory` → `Blog`
   - `SiteSetting`, `AuditLog`

## Monetary & Integrity Rules
- All prices, taxes, discounts, and refunds use `Decimal(12, 2)`.
- Critical operations (orders, payment confirmation, enrollments, exam submission) use database transactions (`prisma.$transaction`).
