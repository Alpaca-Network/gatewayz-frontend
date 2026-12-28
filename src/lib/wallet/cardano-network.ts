// Which Cardano network a wallet must be on. Anything but "preprod" is mainnet,
// so production never leaves mainnet unless the backend says so. Preprod exists
// only for testnet demos: tADA from the faucet, no real value.
// The inference balance page reads its network from the build (src/lib/inference-balance/flag.ts).
export type CardanoNetwork = 'mainnet' | 'preprod';

export interface CardanoNetworkConfig {
  /** CIP-30 getNetworkId(): 1 on mainnet, 0 on every testnet. */
  walletNetworkId: number;
  /** Key-hash reward address prefix (header 0xe1 on mainnet, 0xe0 on testnets). */
  stakeAddressPrefix: string;
  /** Payment address prefix, up to and including the bech32 separator. */
  paymentAddressPrefix: string;
}

const NETWORKS: Record<CardanoNetwork, CardanoNetworkConfig> = {
  mainnet: { walletNetworkId: 1, stakeAddressPrefix: 'stake1u', paymentAddressPrefix: 'addr1' },
  preprod: { walletNetworkId: 0, stakeAddressPrefix: 'stake_test1u', paymentAddressPrefix: 'addr_test1' },
};

export function toCardanoNetwork(value: unknown): CardanoNetwork {
  return value === 'preprod' ? 'preprod' : 'mainnet';
}

export function cardanoNetworkConfig(network: CardanoNetwork = 'mainnet'): CardanoNetworkConfig {
  return NETWORKS[network];
}
