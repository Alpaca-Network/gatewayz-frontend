// /vault/balances: the account's AI balances.
import type { Metadata } from 'next';
import { Balances } from '@/components/vault/Balances';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.BALANCES_TITLE));

export default function VaultBalancesPage() {
  return <Balances />;
}
