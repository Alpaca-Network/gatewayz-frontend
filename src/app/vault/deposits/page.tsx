// /vault/deposits: the signed-in account's deposits.
import type { Metadata } from 'next';
import { PositionsList } from '@/components/vault/PositionsList';
import * as copy from '@/components/vault/copy';
import { PageHeader } from '@/components/vault/ui';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.YOUR_DEPOSITS));

export default function VaultDepositsPage() {
  return (
    <>
      <PageHeader title={copy.YOUR_DEPOSITS} intro={copy.YOUR_DEPOSITS_INTRO} />
      <PositionsList />
    </>
  );
}
