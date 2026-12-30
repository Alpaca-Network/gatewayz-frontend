// /vault/statements: statements (not built yet; the page says so).
import type { Metadata } from 'next';
import { Statements } from '@/components/vault/Balances';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.STATEMENTS_TITLE));

export default function VaultStatementsPage() {
  return <Statements />;
}
