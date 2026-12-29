// /vault/deposits/{id}: one deposit, to change its AI share or withdraw.
import { ManageDeposit } from '@/components/vault/ManageDeposit';

export default async function VaultManageDepositPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ManageDeposit id={id} />;
}
