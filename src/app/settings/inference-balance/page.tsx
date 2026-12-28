// Settings > Inference balance: the account's inference balance and the
// Cardano wallets linked to it. Exists only in builds with the inference
// balance flag on (src/lib/inference-balance/flag.ts); every other build
// serves a 404 here. Not in the settings menu yet: reached by its address.
import { notFound } from 'next/navigation';
import { InferenceBalancePanel } from '@/components/inference-balance/InferenceBalancePanel';
import { isInferenceBalanceEnabled } from '@/lib/inference-balance/flag';

export default function InferenceBalancePage() {
  if (!isInferenceBalanceEnabled()) notFound();
  return <InferenceBalancePanel />;
}
