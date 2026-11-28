import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { privatePageMetadata } from '@/lib/seo';

import SettingsShell from './settings-shell';

// Account settings are private: keep every /settings page out of search indexes.
export const metadata: Metadata = privatePageMetadata('Settings | Gatewayz');

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}
