// Build flag for the inference balance page (Settings > Inference balance).
// Off unless the build sets NEXT_PUBLIC_INFERENCE_BALANCE_ENABLED to exactly
// "true". With it on, the page still shows a balance only when the backend
// reports the account as enabled (its own switch is on for this account).
import { toCardanoNetwork, type CardanoNetwork } from '@/lib/wallet/cardano-network';

export function isInferenceBalanceEnabled(): boolean {
  return process.env.NEXT_PUBLIC_INFERENCE_BALANCE_ENABLED === 'true';
}

/**
 * The Cardano network a wallet must be on to link. Mainnet unless the build
 * sets NEXT_PUBLIC_INFERENCE_BALANCE_CARDANO_NETWORK to exactly "preprod"
 * (the vault's test-network phase). The backend refuses an address of the
 * other network either way.
 */
export function inferenceBalanceNetwork(): CardanoNetwork {
  return toCardanoNetwork(process.env.NEXT_PUBLIC_INFERENCE_BALANCE_CARDANO_NETWORK);
}
