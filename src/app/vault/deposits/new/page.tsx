// /vault/deposits/new: the deposit flow (key-screens design, screen 3).
// `?vault=` preselects a vault; anything that is not an open vault is ignored.
import type { Metadata } from 'next';
import { NewDeposit } from '@/components/vault/NewDeposit';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.DEPOSIT_TITLE));

export default async function VaultNewDepositPage({ searchParams }: { searchParams: Promise<{ vault?: string | string[] }> }) {
  const { vault } = await searchParams;
  return <NewDeposit vaultId={typeof vault === 'string' ? vault : null} />;
}
