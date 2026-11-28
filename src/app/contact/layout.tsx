import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Contact Gatewayz | Gatewayz',
  description:
    'Questions about Gatewayz or enterprise plans? Send the team a message.',
  path: '/contact',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
