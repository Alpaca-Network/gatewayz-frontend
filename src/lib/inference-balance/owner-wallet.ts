"use client";

// Connects a Cardano wallet (CIP-30) and signs the link message with its
// payment key (CIP-8). A vault position names its owner by payment key, so
// this is the key that must be linked for the position's usage to reach the
// account; ../wallet/cardano-wallet.ts links the stake key instead.
//
// Connecting and signing move no funds and send no transaction.
import type { BrowserWallet } from '@meshsdk/wallet';
import { CardanoWalletError } from '@/lib/wallet/cardano-wallet';
import { cardanoNetworkConfig, type CardanoNetwork } from '@/lib/wallet/cardano-network';

export interface ConnectedOwnerWallet {
  key: string;
  wallet: BrowserWallet;
  /** Bech32 payment address, lower case: `addr1...`. */
  address: string;
}

// The character after the prefix encodes the address type. These are the
// types whose payment part is a key: base (q, y), pointer (g), enterprise (v).
// The others pay to a script, which has no key to sign with.
const KEY_PAYMENT_TYPES = new Set(['q', 'y', 'g', 'v']);

/** True for an address of this network whose payment part is a key. */
export function isKeyPaymentAddress(address: string, network: CardanoNetwork): boolean {
  const { paymentAddressPrefix } = cardanoNetworkConfig(network);
  return address.startsWith(paymentAddressPrefix) && KEY_PAYMENT_TYPES.has(address.charAt(paymentAddressPrefix.length));
}

/**
 * Enables the CIP-30 wallet under `window.cardano[key]` and reads the address
 * whose payment key will be linked: the wallet's change address, which is
 * where a single-address wallet holds its positions.
 */
export async function connectOwnerWallet(key: string, network: CardanoNetwork): Promise<ConnectedOwnerWallet> {
  const { walletNetworkId } = cardanoNetworkConfig(network);
  const { BrowserWallet } = await import('@meshsdk/wallet');
  const wallet = await BrowserWallet.enable(key);
  if ((await wallet.getNetworkId()) !== walletNetworkId) {
    throw new CardanoWalletError(
      network === 'preprod'
        ? 'Switch your wallet to the Cardano preprod testnet and connect again.'
        : 'Switch your wallet to Cardano mainnet and connect again.',
    );
  }
  const address = (await wallet.getChangeAddress())?.toLowerCase();
  if (!address) throw new CardanoWalletError('This wallet did not share an address.');
  if (!isKeyPaymentAddress(address, network)) {
    throw new CardanoWalletError('This wallet uses a script address, which cannot sign. Use a regular wallet.');
  }
  return { key, wallet, address };
}

/**
 * CIP-30 signData with the payment key of `connected.address`. The user reads
 * `message`; the wallet signs `payload_hex`. They must be the same text, or
 * the user would be signing something they were not shown. The message must
 * also name the connected address and the signed-in account: a message that
 * names another account would send this wallet's balance to it. With no
 * account known, nothing is signed. Returns COSE_Sign1 and COSE_Key, both hex.
 */
export async function signOwnerLinkMessage(
  connected: ConnectedOwnerWallet,
  nonce: { message: string; payload_hex: string | null },
  accountId: number | null,
): Promise<{ signature: string; key: string }> {
  if (accountId === null || !nonce.message.includes(`to Gatewayz account ${accountId}.\n`)) {
    throw new CardanoWalletError('The message to sign did not name your account. Nothing was signed. Please try again.');
  }
  const expectedHex = utf8ToHex(nonce.message);
  if (nonce.payload_hex && nonce.payload_hex.toLowerCase() !== expectedHex) {
    throw new CardanoWalletError('The message to sign did not match. Please try again.');
  }
  if (!nonce.message.includes(`Address: ${connected.address}\n`)) {
    throw new CardanoWalletError('The message to sign named another address. Please try again.');
  }
  const { signature, key } = await connected.wallet.signData(expectedHex, connected.address, false);
  return { signature, key };
}

function utf8ToHex(text: string): string {
  return Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, '0')).join('');
}
