import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PublicSiteConfig } from '@lms/shared';
import { AppProviders } from '@/components/providers/AppProviders';
import { PublicShell } from '@/components/layout/PublicShell';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';

const sampleConfig: PublicSiteConfig = {
  general: {
    siteName: 'Apex Academy LMS',
    tagline: 'Structured Learning & Mock Exams',
    logoUrl: null,
    faviconUrl: null,
    websiteUrl: 'http://localhost:3000',
    contactEmail: 'support@lmsplatform.local',
    phone: '+91-9876543210',
    address: 'New Delhi, India',
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD MMM YYYY',
    currency: 'INR',
    defaultLanguage: 'en',
  },
  appearance: {
    primaryColor: '#0f4c81',
    secondaryColor: '#1e293b',
    accentColor: '#0ea5e9',
    backgroundColor: '#f8fafc',
    headerStyle: 'sticky',
    footerCopyright: 'All rights reserved.',
  },
  seo: {
    defaultMetaTitle: 'Apex Academy LMS',
    defaultMetaDescription: 'LMS Platform',
    defaultOgImage: null,
    googleVerification: null,
    analyticsId: null,
  },
  system: {
    maintenanceMode: false,
    registrationEnabled: true,
  },
  menus: {
    header: {
      id: 'm1',
      name: 'Header',
      slug: 'main-header',
      location: 'HEADER',
      items: [
        {
          id: 'mi1',
          label: 'Courses',
          url: '/courses',
          target: '_self',
          isMegaMenu: false,
          displayOrder: 0,
          children: [],
        },
      ],
    },
    footer: null,
  },
  homepage: {
    id: 'p1',
    title: 'Home',
    slug: 'home',
    isHomepage: true,
    robotsIndex: true,
    robotsFollow: true,
    sections: [
      {
        id: 'sec1',
        type: 'hero',
        title: 'Hero',
        isEnabled: true,
        displayOrder: 0,
        config: {
          headline: 'Database Driven Hero Title',
          subheadline: 'Learn with confidence',
        },
      },
    ],
  },
};

describe('PublicShell & PageBlockRenderer', () => {
  it('renders dynamic site name, menu items, and homepage sections', () => {
    render(
      <AppProviders>
        <PublicShell config={sampleConfig}>
          <PageBlockRenderer sections={sampleConfig.homepage?.sections ?? []} />
        </PublicShell>
      </AppProviders>,
    );

    expect(screen.getAllByText('Apex Academy LMS').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Courses' })).toHaveAttribute('href', '/courses');
    expect(screen.getByText('Database Driven Hero Title')).toBeInTheDocument();
  });
});
