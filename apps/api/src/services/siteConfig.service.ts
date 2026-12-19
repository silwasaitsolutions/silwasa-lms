import type {
  PageBlockType,
  PublicMenu,
  PublicMenuItem,
  PublicPageSummary,
  PublicSiteConfig,
} from '@lms/shared';
import { siteConfigRepository } from '../repositories/siteConfig.repository.js';

type RawMenuItem = {
  id: string;
  parentId: string | null;
  label: string;
  url: string;
  target: string;
  isMegaMenu: boolean;
  displayOrder: number;
};

function buildMenuTree(items: RawMenuItem[]): PublicMenuItem[] {
  const byParent = new Map<string | null, RawMenuItem[]>();
  for (const item of items) {
    const list = byParent.get(item.parentId) ?? [];
    list.push(item);
    byParent.set(item.parentId, list);
  }

  const mapNode = (item: RawMenuItem): PublicMenuItem => ({
    id: item.id,
    label: item.label,
    url: item.url,
    target: item.target === '_blank' ? '_blank' : '_self',
    isMegaMenu: item.isMegaMenu,
    displayOrder: item.displayOrder,
    children: (byParent.get(item.id) ?? []).map(mapNode),
  });

  return (byParent.get(null) ?? []).map(mapNode);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export class SiteConfigService {
  async getPublicSiteConfig(): Promise<PublicSiteConfig> {
    const [settingsRows, menuRows, homepageRow] = await Promise.all([
      siteConfigRepository.getPublicSettings(),
      siteConfigRepository.getActiveMenus(),
      siteConfigRepository.getPublishedHomepage(),
    ]);

    const settingsMap = new Map<string, unknown>();
    for (const row of settingsRows) {
      settingsMap.set(row.key, row.value);
    }

    const headerRow = menuRows.find((m) => m.location === 'HEADER') ?? null;
    const footerRow = menuRows.find((m) => m.location === 'FOOTER') ?? null;

    const toPublicMenu = (row: typeof headerRow): PublicMenu | null =>
      row
        ? {
            id: row.id,
            name: row.name,
            slug: row.slug,
            location: row.location,
            isActive: row.isActive,
            items: buildMenuTree(row.items),
          }
        : null;

    const homepage: PublicPageSummary | null = homepageRow
      ? {
          id: homepageRow.id,
          title: homepageRow.title,
          slug: homepageRow.slug,
          isHomepage: homepageRow.isHomepage,
          customCss: homepageRow.customCss,
          seoTitle: homepageRow.seoTitle,
          metaDescription: homepageRow.metaDescription,
          metaKeywords: homepageRow.metaKeywords,
          canonicalUrl: homepageRow.canonicalUrl,
          ogTitle: homepageRow.ogTitle,
          ogDescription: homepageRow.ogDescription,
          ogImage: homepageRow.ogImage,
          robotsIndex: homepageRow.robotsIndex,
          robotsFollow: homepageRow.robotsFollow,
          sections: homepageRow.sections.map((section) => ({
            id: section.id,
            type: section.blockType as PageBlockType,
            title: section.title ?? undefined,
            isEnabled: section.isEnabled,
            displayOrder: section.displayOrder,
            config:
              typeof section.config === 'object' && section.config !== null
                ? (section.config as Record<string, unknown>)
                : {},
          })),
        }
      : null;

    return {
      general: {
        siteName: asString(settingsMap.get('general.siteName'), 'LMS Platform'),
        tagline: asString(
          settingsMap.get('general.tagline'),
          'Online Courses & Competitive Examination Portal',
        ),
        logoUrl: asNullableString(settingsMap.get('general.logoUrl')),
        faviconUrl: asNullableString(settingsMap.get('general.faviconUrl')),
        websiteUrl: asString(settingsMap.get('general.websiteUrl'), 'http://localhost:3000'),
        contactEmail: asString(
          settingsMap.get('general.contactEmail'),
          'support@lmsplatform.local',
        ),
        phone: asString(settingsMap.get('general.phone'), ''),
        address: asString(settingsMap.get('general.address'), ''),
        timezone: asString(settingsMap.get('general.timezone'), 'Asia/Kolkata'),
        dateFormat: asString(settingsMap.get('general.dateFormat'), 'DD MMM YYYY'),
        currency: asString(settingsMap.get('general.currency'), 'INR'),
        defaultLanguage: asString(settingsMap.get('general.defaultLanguage'), 'en'),
      },
      appearance: {
        primaryColor: asString(settingsMap.get('appearance.primaryColor'), '#0f4c81'),
        secondaryColor: asString(settingsMap.get('appearance.secondaryColor'), '#1e293b'),
        accentColor: asString(settingsMap.get('appearance.accentColor'), '#0ea5e9'),
        backgroundColor: asString(settingsMap.get('appearance.backgroundColor'), '#f8fafc'),
        headerStyle: asString(settingsMap.get('appearance.headerStyle'), 'sticky'),
        footerCopyright: asString(
          settingsMap.get('appearance.footerCopyright'),
          'All rights reserved.',
        ),
      },
      seo: {
        defaultMetaTitle: asString(
          settingsMap.get('seo.defaultMetaTitle'),
          'LMS Platform — Courses & Online Test Series',
        ),
        defaultMetaDescription: asString(
          settingsMap.get('seo.defaultMetaDescription'),
          'Database-driven Learning Management System and Online Examination Portal.',
        ),
        defaultOgImage: asNullableString(settingsMap.get('seo.defaultOgImage')),
        googleVerification: asNullableString(settingsMap.get('seo.googleVerification')),
        analyticsId: asNullableString(settingsMap.get('seo.analyticsId')),
      },
      system: {
        maintenanceMode: asBoolean(settingsMap.get('system.maintenanceMode'), false),
        registrationEnabled: asBoolean(settingsMap.get('system.registrationEnabled'), true),
      },
      menus: {
        header: toPublicMenu(headerRow),
        footer: toPublicMenu(footerRow),
      },
      homepage,
    };
  }
}

export const siteConfigService = new SiteConfigService();
