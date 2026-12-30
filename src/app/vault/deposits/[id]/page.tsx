// /vault/deposits/{id}: one deposit, to change its AI share or withdraw.
import type { Metadata } from 'next';
import { ManageDeposit } from '@/components/vault/ManageDeposit';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.MANAGE_TITLE));

export default async function VaultManageDepositPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ManageDeposit id={id} />;
}
