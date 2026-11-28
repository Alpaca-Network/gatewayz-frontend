import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'AI model developers | Gatewayz',
  description:
    "Browse the organisations building the models available on Gatewayz, with their model counts and links to each model's pricing and details.",
  path: '/developers',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
