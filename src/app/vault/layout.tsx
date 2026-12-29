// Gatewayz Vault dashboard (vault PRD 7.13). Exists only in builds with the
// vault dashboard flag on (src/lib/vault/flag.ts); every other build serves
// a 404 at every address under /vault. Not in the site menu yet: reached by
// its address.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { VaultShell } from '@/components/vault/shell';
import { privatePageMetadata } from '@/lib/seo';
import { isVaultDashboardEnabled } from '@/lib/vault/flag';

export const metadata: Metadata = privatePageMetadata('Vault | Gatewayz');

export default function VaultLayout({ children }: { children: ReactNode }) {
  if (!isVaultDashboardEnabled()) notFound();
  return <VaultShell>{children}</VaultShell>;
}
