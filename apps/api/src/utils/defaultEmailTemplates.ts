export type DefaultEmailTemplateSeed = {
  code: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
};

export const DEFAULT_EMAIL_TEMPLATES: DefaultEmailTemplateSeed[] = [
  {
    code: 'welcome',
    name: 'Welcome Email',
    subject: 'Welcome to our Learning Platform, {{student_name}}!',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Welcome aboard! Your account ({{student_email}}) is ready. Start exploring courses and online test series today.</p>',
    textBody:
      'Hello {{student_name}}, welcome aboard! Your account ({{student_email}}) is ready.',
  },
  {
    code: 'registration_confirmation',
    name: 'Registration Confirmation',
    subject: 'Registration Received — Verify Your Email',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Thank you for registering with {{student_email}}. Please verify your email address via <a href="{{verification_link}}">this verification link</a>.</p>',
    textBody:
      'Hello {{student_name}}, thank you for registering ({{student_email}}). Verify your email: {{verification_link}}',
  },
  {
    code: 'email_verification',
    name: 'Email Verification',
    subject: 'Verify your email address',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Please verify your email address by clicking <a href="{{verification_link}}">Verify Email</a> or entering OTP <strong>{{otp_code}}</strong>.</p>',
    textBody:
      'Hello {{student_name}}, verify your email at {{verification_link}} or enter OTP: {{otp_code}}',
  },
  {
    code: 'otp_email',
    name: 'OTP Verification Email',
    subject: 'Your Verification OTP Code',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Your one-time verification code is <strong>{{otp_code}}</strong>. It expires shortly.</p>',
    textBody: 'Hello {{student_name}}, your verification OTP code is: {{otp_code}}',
  },
  {
    code: 'password_reset',
    name: 'Password Reset',
    subject: 'Reset your password',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Reset your password using <a href="{{reset_link}}">this secure reset link</a>. If you did not request this, you can safely ignore this email.</p>',
    textBody: 'Hello {{student_name}}, reset your password here: {{reset_link}}',
  },
  {
    code: 'course_enrollment',
    name: 'Course Enrollment Confirmation',
    subject: 'Enrolled in {{course_name}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>You are now enrolled in <strong>{{course_name}}</strong>. Visit your student dashboard to begin learning.</p>',
    textBody:
      'Hello {{student_name}}, you are now enrolled in {{course_name}}. Visit your student dashboard to start learning.',
  },
  {
    code: 'test_series_enrollment',
    name: 'Test Series Enrollment Confirmation',
    subject: 'Enrolled in {{test_series_name}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>You are now enrolled in <strong>{{test_series_name}}</strong>. Log in to your portal to attempt mock exams.</p>',
    textBody: 'Hello {{student_name}}, you are now enrolled in {{test_series_name}}.',
  },
  {
    code: 'order_confirmation',
    name: 'Order Confirmation',
    subject: 'Order Confirmation: {{order_id}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Thank you for your order <strong>{{order_id}}</strong> totaling <strong>{{amount}}</strong>.</p>',
    textBody:
      'Hello {{student_name}}, thank you for your order {{order_id}} totaling {{amount}}.',
  },
  {
    code: 'payment_success',
    name: 'Payment Success',
    subject: 'Payment Confirmed: {{order_id}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>We received your payment of <strong>{{amount}}</strong> for order <strong>{{order_id}}</strong>. Your access is now active.</p>',
    textBody:
      'Hello {{student_name}}, we received your payment of {{amount}} for order {{order_id}}. Your access is active.',
  },
  {
    code: 'payment_failed',
    name: 'Payment Failure Notification',
    subject: 'Payment Failed for Order {{order_id}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Your payment attempt for order <strong>{{order_id}}</strong> ({{amount}}) could not be completed. Please retry from your Orders page.</p>',
    textBody:
      'Hello {{student_name}}, your payment attempt for order {{order_id}} ({{amount}}) failed. Please retry from your Orders page.',
  },
  {
    code: 'refund_notification',
    name: 'Refund Notification',
    subject: 'Refund Processed: {{order_id}}',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>A refund of <strong>{{amount}}</strong> for order <strong>{{order_id}}</strong> has been processed.</p>',
    textBody:
      'Hello {{student_name}}, a refund of {{amount}} for order {{order_id}} has been processed.',
  },
  {
    code: 'certificate_issued',
    name: 'Certificate Notification',
    subject: 'Certificate Issued!',
    htmlBody:
      '<p>Congratulations {{student_name}},</p><p>Your certificate for <strong>{{course_name}}</strong> has been issued and is ready to download from your dashboard.</p>',
    textBody:
      'Congratulations {{student_name}}, your certificate for {{course_name}} is ready to download.',
  },
  {
    code: 'exam_result',
    name: 'Examination Result Notification',
    subject: 'Examination Submission & Result Update',
    htmlBody:
      '<p>Hello {{student_name}},</p><p>Your examination submission for <strong>{{test_series_name}}</strong> has been recorded. Check your dashboard for detailed performance analytics.</p>',
    textBody:
      'Hello {{student_name}}, your examination submission for {{test_series_name}} has been recorded.',
  },
  {
    code: 'admin_notification',
    name: 'Admin / Contact Inquiry Notification',
    subject: 'Platform Notification',
    htmlBody:
      '<p>Administrator Alert:</p><p>{{message}}</p><p>Sender: {{student_name}} ({{student_email}})</p>',
    textBody: 'Administrator Alert: {{message}} (From: {{student_name}} {{student_email}})',
  },
];
