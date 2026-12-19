import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, PublishStatus, UserStatus } from '@prisma/client';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import { DEFAULT_EMAIL_TEMPLATES } from '../src/utils/defaultEmailTemplates.js';

const prisma = new PrismaClient();

async function seedRolesAndPermissions() {
  const roles = [
    {
      code: ROLE_CODES.SUPER_ADMIN,
      name: 'Super Admin',
      description: 'Full unrestricted administrative control across the entire platform',
      isSystem: true,
    },
    {
      code: ROLE_CODES.ADMIN,
      name: 'Administrator',
      description: 'Operational administrator for courses, exams, students, and CMS',
      isSystem: true,
    },
    {
      code: ROLE_CODES.INSTRUCTOR,
      name: 'Instructor',
      description: 'Authorized educator managing assigned courses and test series',
      isSystem: true,
    },
    {
      code: ROLE_CODES.STUDENT,
      name: 'Student',
      description: 'Registered learner with access to enrolled courses and test series',
      isSystem: true,
    },
    {
      code: ROLE_CODES.SUPPORT_STAFF,
      name: 'Support Staff',
      description: 'Student support and order inquiry assistance',
      isSystem: true,
    },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description, isSystem: role.isSystem },
      create: role,
    });
  }

  const permissionEntries = Object.values(PERMISSIONS).map((code) => {
    const [modulePart] = code.split(':');
    return {
      code,
      name: code.replace(/[:_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      module: modulePart ?? 'core',
    };
  });

  for (const perm of permissionEntries) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module },
      create: perm,
    });
  }

  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: ROLE_CODES.SUPER_ADMIN },
  });
  const allPermissions = await prisma.permission.findMany();

  for (const permission of allPermissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: superAdminRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: superAdminRole.id,
        permissionId: permission.id,
      },
    });
  }

  const roleDefaultPermissions: Record<string, string[]> = {
    [ROLE_CODES.ADMIN]: Object.values(PERMISSIONS).filter(
      (code) => code !== PERMISSIONS.USERS_ROLES_MANAGE,
    ),
    [ROLE_CODES.INSTRUCTOR]: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.COURSES_MANAGE,
      PERMISSIONS.TEST_SERIES_MANAGE,
      PERMISSIONS.QUESTION_BANK_MANAGE,
      PERMISSIONS.EXAMS_MANAGE,
      PERMISSIONS.REPORTS_VIEW,
    ],
    [ROLE_CODES.SUPPORT_STAFF]: [
      PERMISSIONS.DASHBOARD_VIEW,
      PERMISSIONS.STUDENTS_MANAGE,
      PERMISSIONS.ENROLLMENTS_MANAGE,
      PERMISSIONS.ORDERS_MANAGE,
    ],
  };

  for (const [roleCode, permCodes] of Object.entries(roleDefaultPermissions)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) continue;
    const existingCount = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existingCount > 0) continue;

    for (const permCode of permCodes) {
      const perm = allPermissions.find((p) => p.code === permCode);
      if (!perm) continue;
      await prisma.rolePermission.create({
        data: { roleId: role.id, permissionId: perm.id },
      });
    }
  }
}

async function seedSuperAdminUser() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@lmsplatform.local';
  const adminName = process.env.SEED_ADMIN_NAME || 'Super Admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456ChangeMe!';

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: ROLE_CODES.SUPER_ADMIN },
  });

  const user = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: adminName,
      status: UserStatus.ACTIVE,
    },
    create: {
      fullName: adminName,
      email: adminEmail,
      passwordHash,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: user.id,
        roleId: superAdminRole.id,
      },
    },
    update: {},
    create: {
      userId: user.id,
      roleId: superAdminRole.id,
    },
  });
}

async function seedSiteSettings() {
  const defaults = [
    { key: 'general.siteName', group: 'general', value: 'Apex Academy LMS', isPublic: true },
    {
      key: 'general.tagline',
      group: 'general',
      value: 'Structured Online Courses & Mock Examination Platform',
      isPublic: true,
    },
    { key: 'general.websiteUrl', group: 'general', value: 'http://localhost:3000', isPublic: true },
    {
      key: 'general.contactEmail',
      group: 'general',
      value: 'support@lmsplatform.local',
      isPublic: true,
    },
    { key: 'general.phone', group: 'general', value: '+91-9876543210', isPublic: true },
    { key: 'general.address', group: 'general', value: 'New Delhi, India', isPublic: true },
    { key: 'general.timezone', group: 'general', value: 'Asia/Kolkata', isPublic: true },
    { key: 'general.dateFormat', group: 'general', value: 'DD MMM YYYY', isPublic: true },
    { key: 'general.currency', group: 'general', value: 'INR', isPublic: true },
    { key: 'general.defaultLanguage', group: 'general', value: 'en', isPublic: true },
    { key: 'appearance.primaryColor', group: 'appearance', value: '#0f4c81', isPublic: true },
    { key: 'appearance.secondaryColor', group: 'appearance', value: '#1e293b', isPublic: true },
    { key: 'appearance.accentColor', group: 'appearance', value: '#0ea5e9', isPublic: true },
    { key: 'appearance.backgroundColor', group: 'appearance', value: '#f8fafc', isPublic: true },
    {
      key: 'seo.defaultMetaTitle',
      group: 'seo',
      value: 'Apex Academy LMS — Courses & Online Test Series',
      isPublic: true,
    },
    {
      key: 'seo.defaultMetaDescription',
      group: 'seo',
      value:
        'Database-driven Learning Management System and Online Examination Platform for courses, mock exams, and analytics.',
      isPublic: true,
    },
    { key: 'system.maintenanceMode', group: 'system', value: false, isPublic: true },
    { key: 'system.registrationEnabled', group: 'system', value: true, isPublic: true },
    { key: 'system.allowDuplicatePhone', group: 'system', value: false, isPublic: false },
  ];

  for (const setting of defaults) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }
}

async function seedMenusAndPages() {
  const headerMenu = await prisma.menu.upsert({
    where: { slug: 'main-header' },
    update: {},
    create: {
      name: 'Main Header Navigation',
      slug: 'main-header',
      location: 'HEADER',
      isActive: true,
    },
  });

  const existingHeaderItems = await prisma.menuItem.count({ where: { menuId: headerMenu.id } });
  if (existingHeaderItems === 0) {
    await prisma.menuItem.createMany({
      data: [
        { menuId: headerMenu.id, label: 'Home', url: '/', displayOrder: 0 },
        { menuId: headerMenu.id, label: 'Courses', url: '/courses', displayOrder: 1 },
        { menuId: headerMenu.id, label: 'Test Series', url: '/test-series', displayOrder: 2 },
        { menuId: headerMenu.id, label: 'Pricing', url: '/pricing', displayOrder: 3 },
        { menuId: headerMenu.id, label: 'Blog', url: '/blog', displayOrder: 4 },
        { menuId: headerMenu.id, label: 'About', url: '/about-us', displayOrder: 5 },
        { menuId: headerMenu.id, label: 'Contact', url: '/contact-us', displayOrder: 6 },
      ],
    });
  }

  const footerMenu = await prisma.menu.upsert({
    where: { slug: 'main-footer' },
    update: {},
    create: {
      name: 'Main Footer Navigation',
      slug: 'main-footer',
      location: 'FOOTER',
      isActive: true,
    },
  });

  const existingFooterItems = await prisma.menuItem.count({ where: { menuId: footerMenu.id } });
  if (existingFooterItems === 0) {
    await prisma.menuItem.createMany({
      data: [
        { menuId: footerMenu.id, label: 'FAQ', url: '/faq', displayOrder: 0 },
        { menuId: footerMenu.id, label: 'Privacy Policy', url: '/privacy-policy', displayOrder: 1 },
        {
          menuId: footerMenu.id,
          label: 'Terms & Conditions',
          url: '/terms-and-conditions',
          displayOrder: 2,
        },
        { menuId: footerMenu.id, label: 'Refund Policy', url: '/refund-policy', displayOrder: 3 },
      ],
    });
  }

  const homePage = await prisma.page.upsert({
    where: { slug: 'home' },
    update: {},
    create: {
      title: 'Home',
      slug: 'home',
      isHomepage: true,
      status: PublishStatus.PUBLISHED,
      publishedAt: new Date(),
      seoTitle: 'Apex Academy LMS — Online Courses & Mock Examinations',
      metaDescription:
        'Master competitive exams with structured courses, full-length mock tests, and detailed analytics.',
    },
  });

  const homeSectionsCount = await prisma.pageSection.count({ where: { pageId: homePage.id } });
  if (homeSectionsCount === 0) {
    await prisma.pageSection.createMany({
      data: [
        {
          pageId: homePage.id,
          blockType: 'hero',
          title: 'Hero Banner',
          isEnabled: true,
          displayOrder: 0,
          config: {
            eyebrow: 'Customizable LMS & Examination Platform',
            headline: 'Learn with structure. Practice under real exam conditions.',
            subheadline:
              'Access video courses, curated study materials, and timed mock test series with instant server-verified analytics.',
            primaryCtaLabel: 'Explore Courses',
            primaryCtaUrl: '/courses',
            secondaryCtaLabel: 'Browse Test Series',
            secondaryCtaUrl: '/test-series',
          },
        },
        {
          pageId: homePage.id,
          blockType: 'statistics',
          title: 'Platform Highlights',
          isEnabled: true,
          displayOrder: 1,
          config: {
            items: [
              { label: 'Structured Learning', value: 'Modules & Lessons' },
              { label: 'Server-Timed Exams', value: 'Real-Time Autosave' },
              { label: 'Question Types', value: '7 Supported Formats' },
              { label: 'Payment Gateways', value: '4 Indian Gateways' },
            ],
          },
        },
        {
          pageId: homePage.id,
          blockType: 'features',
          title: 'Core Platform Capabilities',
          isEnabled: true,
          displayOrder: 2,
          config: {
            heading: 'Built for serious academies and learners',
            items: [
              {
                title: 'Dynamic CMS & Page Builder',
                description:
                  'Manage pages, homepage sections, navigation menus, and SEO metadata directly from the Super Admin dashboard.',
              },
              {
                title: 'Comprehensive LMS Curriculum',
                description:
                  'Organize courses into modules and chapters with video lessons, PDFs, assignments, and completion tracking.',
              },
              {
                title: 'Secure Online Examination Engine',
                description:
                  'Server-authoritative exam timers, idempotent submission, negative marking, leaderboards, and detailed analytics.',
              },
            ],
          },
        },
        {
          pageId: homePage.id,
          blockType: 'cta',
          title: 'Get Started CTA',
          isEnabled: true,
          displayOrder: 3,
          config: {
            headline: 'Ready to begin your preparation?',
            description:
              'Create your student account or sign in to access your courses and test series.',
            buttonLabel: 'Student Registration',
            buttonUrl: '/register',
          },
        },
      ],
    });
  }

  const staticPages = [
    { slug: 'about-us', title: 'About Us' },
    { slug: 'contact-us', title: 'Contact Us' },
    { slug: 'pricing', title: 'Pricing' },
    { slug: 'faq', title: 'Frequently Asked Questions' },
    { slug: 'privacy-policy', title: 'Privacy Policy' },
    { slug: 'terms-and-conditions', title: 'Terms and Conditions' },
    { slug: 'refund-policy', title: 'Refund Policy' },
  ];

  for (const page of staticPages) {
    await prisma.page.upsert({
      where: { slug: page.slug },
      update: {},
      create: {
        title: page.title,
        slug: page.slug,
        isHomepage: false,
        status: PublishStatus.PUBLISHED,
        publishedAt: new Date(),
        seoTitle: page.title,
      },
    });
  }
}

async function seedTaxonomyAndTemplates() {
  const categories = [
    { name: 'Competitive Exams', slug: 'competitive-exams', targetType: 'COURSE' as const },
    { name: 'Foundation Courses', slug: 'foundation-courses', targetType: 'COURSE' as const },
    { name: 'All India Mock Tests', slug: 'all-india-mock-tests', targetType: 'TEST_SERIES' as const },
    { name: 'Exam Strategy & Guides', slug: 'exam-strategy', targetType: 'BLOG' as const },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: {
        slug_targetType: {
          slug: cat.slug,
          targetType: cat.targetType,
        },
      },
      update: {},
      create: cat,
    });
  }

  const existingDefaultCert = await prisma.certificateTemplate.findFirst({
    where: { isDefault: true },
  });
  if (!existingDefaultCert) {
    await prisma.certificateTemplate.create({
      data: {
        name: 'Standard Completion Certificate',
        isDefault: true,
        layoutConfig: {
          orientation: 'landscape',
          titleText: 'Certificate of Completion',
          subtitleText: 'This certifies that {{student_name}} has successfully completed {{item_title}}.',
        },
      },
    });
  }

  for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { code: tpl.code },
      update: {},
      create: tpl,
    });
  }
}

async function main() {
  await seedRolesAndPermissions();
  await seedSuperAdminUser();
  await seedSiteSettings();
  await seedMenusAndPages();
  await seedTaxonomyAndTemplates();
  console.log('Database seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
