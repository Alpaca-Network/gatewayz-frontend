import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Claude Code with Gatewayz: one key, every model | Gatewayz',
  description:
    'Run Claude Code on Gatewayz with native Anthropic Messages and every model in the catalog behind one key. Setup steps, model switching and troubleshooting.',
  path: '/claude-code',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
