import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Set up OpenCode with Gatewayz | Gatewayz',
  description:
    'One command connects OpenCode to Gatewayz, giving your terminal agent every model in the Gatewayz catalog behind a single key.',
  path: '/start/opencode',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
