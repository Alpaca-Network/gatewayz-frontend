import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Start chatting with AI models | Gatewayz',
  description:
    'Chat with models from every major provider in one place. Start from a preset or ask anything.',
  path: '/start/chat',
});

export default function Layout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
