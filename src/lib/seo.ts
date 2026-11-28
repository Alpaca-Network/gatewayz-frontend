import type { Metadata } from 'next';

/**
 * Per-page metadata helpers for beta.gatewayz.ai.
 *
 * The root layout (`src/app/metadata.ts`) sets site-wide defaults, but it must
 * not set a canonical: a canonical on the root layout is inherited by every
 * route that doesn't override it, which would point the whole app at `/`.
 * Each public page sets its own title, description and canonical through
 * `pageMetadata()`; authenticated and transactional surfaces use
 * `privatePageMetadata()` so they are kept out of search indexes.
 */

export const SITE_URL = 'https://beta.gatewayz.ai';
const OG_IMAGE = '/og-image.png';

export interface PageMetadataInput {
  /** Full document title, including the "| Gatewayz" suffix. */
  title: string;
  description: string;
  /** Path on beta.gatewayz.ai, starting with `/` (e.g. `/models`). */
  path: string;
  keywords?: string[];
  /** Open Graph type; defaults to `website`. */
  type?: 'website' | 'article';
  /** Optional title for social cards when it should differ from `title`. */
  socialTitle?: string;
}

/** Normalise a path into a canonical URL on beta.gatewayz.ai (no trailing slash). */
export function canonicalUrl(path: string): string {
  const clean = `/${path.replace(/^\/+/, '')}`.replace(/\/+$/, '');
  return `${SITE_URL}${clean === '' ? '/' : clean}`;
}

/** Metadata for an indexable public page: title, description, canonical, OG and Twitter. */
export function pageMetadata({
  title,
  description,
  path,
  keywords,
  type = 'website',
  socialTitle,
}: PageMetadataInput): Metadata {
  const url = canonicalUrl(path);
  const social = socialTitle ?? title;
  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical: url },
    openGraph: {
      type,
      locale: 'en_US',
      url,
      siteName: 'Gatewayz',
      title: social,
      description,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: social, type: 'image/png' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: social,
      description,
      images: [OG_IMAGE],
      creator: '@gatewayz_ai',
    },
  };
}

/** Metadata for authenticated or transactional pages: a plain title and noindex. */
export function privatePageMetadata(title: string): Metadata {
  return {
    title,
    robots: {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    },
  };
}
