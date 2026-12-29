// /vault/deposits/new: the deposit flow (key-screens design, screen 3).
// `?vault=` preselects a vault; anything that is not an open vault is ignored.
import { NewDeposit } from '@/components/vault/NewDeposit';

export default async function VaultNewDepositPage({ searchParams }: { searchParams: Promise<{ vault?: string | string[] }> }) {
  const { vault } = await searchParams;
  return <NewDeposit vaultId={typeof vault === 'string' ? vault : null} />;
}
