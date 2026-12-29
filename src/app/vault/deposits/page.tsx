// /vault/deposits: the signed-in account's deposits.
import * as copy from '@/components/vault/copy';
import { PositionsList } from '@/components/vault/PositionsList';
import { PageHeader } from '@/components/vault/ui';

export default function VaultDepositsPage() {
  return (
    <>
      <PageHeader title={copy.YOUR_DEPOSITS} intro={copy.YOUR_DEPOSITS_INTRO} />
      <PositionsList />
    </>
  );
}
