import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { privatePageMetadata } from '@/lib/seo';

// Authenticated / transactional surface: keep it out of search indexes.
export const metadata: Metadata = privatePageMetadata("Playground | Gatewayz");

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
