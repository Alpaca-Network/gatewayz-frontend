import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Model health dashboard | Gatewayz',
  description:
    'Live performance and health metrics for models served through Gatewayz: availability, latency and error rates.',
  path: '/model-health',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
