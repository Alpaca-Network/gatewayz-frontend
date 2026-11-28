import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Make your first API call | Gatewayz',
  description:
    'Get a Gatewayz API key and make your first OpenAI-compatible request in minutes, with copy-paste examples for curl, Python and JavaScript.',
  path: '/start/api',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
