import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Set up Claude Code with Gatewayz | Gatewayz',
  description:
    'One command connects Claude Code to Gatewayz, giving it every model in the Gatewayz catalog behind a single key.',
  path: '/start/claude-code',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
