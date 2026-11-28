/**
 * @jest-environment node
 *
 * Per-page SEO metadata: public pages get their own title and a canonical on
 * beta.gatewayz.ai, private surfaces are noindex, and the root layout never
 * sets a canonical (it would be inherited by every page that doesn't override
 * it).
 */
import type { Metadata } from 'next';

import { canonicalUrl, pageMetadata, privatePageMetadata, SITE_URL } from '../seo';
import { metadata as rootMetadata } from '@/app/metadata';

jest.mock('@/app/models/[...name]/utils', () => ({
  generateStaticParamsForModels: jest.fn(async () => []),
}));

function canonicalOf(m: Metadata): string | undefined {
  const c = m.alternates?.canonical;
  return typeof c === 'string' ? c : (c as URL | undefined)?.toString();
}

describe('canonicalUrl', () => {
  it.each([
    ['/', `${SITE_URL}/`],
    ['', `${SITE_URL}/`],
    ['/models', `${SITE_URL}/models`],
    ['models/', `${SITE_URL}/models`],
    ['//start/api//', `${SITE_URL}/start/api`],
  ])('%p -> %p', (input, expected) => {
    expect(canonicalUrl(input)).toBe(expected);
  });
});

describe('pageMetadata', () => {
  const m = pageMetadata({ title: 'Models | Gatewayz', description: 'All models.', path: '/models' });

  it('sets title, description and canonical', () => {
    expect(m.title).toBe('Models | Gatewayz');
    expect(m.description).toBe('All models.');
    expect(canonicalOf(m)).toBe('https://beta.gatewayz.ai/models');
  });

  it('points og:url at the canonical and keeps the OG image', () => {
    const og = m.openGraph as { url?: string; images?: unknown[]; title?: string };
    expect(og.url).toBe('https://beta.gatewayz.ai/models');
    expect(og.title).toBe('Models | Gatewayz');
    expect(og.images?.length).toBeGreaterThan(0);
  });

  it('does not set robots, so pages inherit the indexable default', () => {
    expect(m.robots).toBeUndefined();
  });
});

describe('privatePageMetadata', () => {
  it('is noindex, nofollow for crawlers and Googlebot', () => {
    const m = privatePageMetadata('Settings | Gatewayz');
    expect(m.title).toBe('Settings | Gatewayz');
    expect(m.robots).toEqual({
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    });
    expect(m.alternates).toBeUndefined();
  });
});

describe('root metadata', () => {
  it('does not set a canonical or an og:url that every page would inherit', () => {
    expect(rootMetadata.alternates).toBeUndefined();
    expect((rootMetadata.openGraph as { url?: string }).url).toBeUndefined();
  });
});

describe('segment layouts', () => {
  it.each([
    ['claude-code', '/claude-code'],
    ['developers', '/developers'],
    ['contact', '/contact'],
    ['model-health', '/model-health'],
    ['start/api', '/start/api'],
    ['start/chat', '/start/chat'],
    ['start/claude-code', '/start/claude-code'],
    ['start/opencode', '/start/opencode'],
  ])('/%s has its own title and canonical', async (segment, path) => {
    const { metadata } = (await import(`@/app/${segment}/layout`)) as { metadata: Metadata };
    expect(canonicalOf(metadata)).toBe(`${SITE_URL}${path}`);
    expect(metadata.title).not.toBe(rootMetadata.title);
    expect(metadata.description).not.toBe(rootMetadata.description);
  });

  it.each(['chat', 'checkout', 'onboarding', 'login', 'signin', 'signup', 'playground'])(
    '/%s is noindex',
    async (segment) => {
      const { metadata } = (await import(`@/app/${segment}/layout`)) as { metadata: Metadata };
      expect(metadata.robots).toMatchObject({ index: false, follow: false });
    },
  );
});

describe('model detail metadata', () => {
  async function metaFor(name: string[]): Promise<Metadata> {
    const { generateMetadata } = await import('@/app/models/[...name]/layout');
    return generateMetadata({ params: Promise.resolve({ name }) });
  }

  it('uses the model id in the title and a lowercased-developer canonical', async () => {
    const m = await metaFor(['OpenAI', 'gpt-4o']);
    expect(m.title).toBe('openai/gpt-4o: pricing, context and API | Gatewayz');
    expect(canonicalOf(m)).toBe(`${SITE_URL}/models/openai/gpt-4o`);
  });

  it('keeps multi-segment model names and encodes each segment once', async () => {
    const m = await metaFor(['near', 'deepseek-ai', 'deepseek%40v3']);
    expect(m.title).toContain('near/deepseek-ai/deepseek@v3');
    expect(canonicalOf(m)).toBe(`${SITE_URL}/models/near/deepseek-ai/deepseek%40v3`);
  });

  it('is noindex for an incomplete model path', async () => {
    const m = await metaFor(['openai']);
    expect(m.robots).toMatchObject({ index: false });
    expect(m.alternates).toBeUndefined();
  });
});
