import type { Metadata } from 'next';

import { pageMetadata } from '@/lib/seo';

import HomePageClient from './home-page-client';

export const metadata: Metadata = pageMetadata({
  title: 'Gatewayz - The inference layer for the agentic economy',
  description:
    'One key and one model-agnostic endpoint for every agent you run — OpenAI-compatible, with native Anthropic Messages.',
  path: '/',
});

export default function Home() {
  return <HomePageClient />;
}
