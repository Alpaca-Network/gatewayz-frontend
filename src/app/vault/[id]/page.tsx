// /vault/{id}: one vault. The id is checked before it is sent anywhere
// (src/lib/vault/api.ts); an address that is not a vault shows "No such vault".
import { VaultDetailView } from '@/components/vault/VaultDetailView';

export default async function VaultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VaultDetailView id={id} />;
}
