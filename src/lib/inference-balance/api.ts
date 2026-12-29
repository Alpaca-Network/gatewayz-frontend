// Typed client for the backend's inference balance endpoints
// (gatewayz-backend src/routes/inference_balance.py and
// src/routes/inference_owner_link.py):
//   GET    /inference-balance                      Bearer: the account's balances
//   POST   /auth/wallet/cardano/owner/nonce        Bearer: message for a payment key to sign
//   POST   /auth/wallet/cardano/owner/link         Bearer: CIP-30 signData proof for that key
//   GET    /inference-balance/owner-keys           Bearer: the linked payment keys
//   DELETE /inference-balance/owner-keys/{hash}    Bearer: unlink one
//
// Every route answers 404 while the backend's switch is off or does not
// cover the account. Amounts are whole tokens sent as decimal strings and
// are kept as strings here: they are never turned into floating point.
import { makeAuthenticatedRequest } from '@/lib/api';
import {
  asObject,
  CardanoLinkApiError,
  cardanoLinkRefusalOf,
  describeCardanoLinkError,
  extractErrorDetail,
  isPaymentMethodRequired,
  readJson,
  toNullableString,
  type CardanoLinkNonce,
} from '@/lib/wallet/cardano-link-api';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.gatewayz.ai';

/** error.type of the 409 sent when the key belongs to another account. */
export const LINKED_TO_OTHER_ACCOUNT = 'owner_key_linked_to_other_account';

const WHOLE_NUMBER = /^(0|[1-9][0-9]*)$/;
const KEY_HASH = /^[0-9a-f]{56}$/;

export interface TokenAmounts {
  /** Whole tokens that can be spent now, as a decimal string. */
  available: string;
  /** Whole tokens set aside for requests in flight, as a decimal string. */
  held: string;
}

export interface InferenceBalanceRow {
  /** The ledger's code for the model. */
  model: string;
  series: number;
  /** The gateway model ids that spend this balance. */
  gatewayModels: string[];
  input: TokenAmounts;
  output: TokenAmounts;
}

export interface InferenceBalance {
  /** The account's identifier on chain, to name when depositing. Null if absent. */
  orgId: string | null;
  /** The most of a request, in basis points, that the balance pays. */
  balanceShareBps: number | null;
  balances: InferenceBalanceRow[];
  /** The backend's wording, shown as sent. */
  disclaimer: string | null;
}

export interface LinkedOwnerKey {
  /** Payment key hash, 56 hex characters. */
  keyHash: string;
  linkedAt: string | null;
}

function amounts(value: unknown): TokenAmounts {
  const v = asObject(value);
  const whole = (x: unknown) => (typeof x === 'string' && WHOLE_NUMBER.test(x) ? x : null);
  const available = whole(v.available);
  const held = whole(v.held);
  // A figure that is not a whole number is a fault, not a zero.
  if (available === null || held === null) {
    throw new CardanoLinkApiError(500, 'The inference balance could not be read.');
  }
  return { available, held };
}

/**
 * GET /inference-balance (Bearer). Null when the backend answers 404: the
 * inference balance is not switched on for this account.
 */
export async function getInferenceBalance(): Promise<InferenceBalance | null> {
  const response = await makeAuthenticatedRequest(`${API_BASE_URL}/inference-balance`);
  if (response.status === 404) return null;
  const d = asObject(await readJson(response));
  // An answer in another shape is a fault, never "you have no balance".
  if (!Array.isArray(d.balances)) throw unreadable('The inference balance could not be read.');
  const rows = d.balances.map(asObject);
  const share = d.balance_share_bps;
  return {
    orgId: toNullableString(d.org_id),
    balanceShareBps: typeof share === 'number' && Number.isInteger(share) && share >= 0 && share <= 10_000 ? share : null,
    balances: rows.map((r) => ({
      model: nonEmptyText(r.model),
      series: wholeSeries(r.series),
      gatewayModels: Array.isArray(r.gateway_models) ? r.gateway_models.filter((m): m is string => typeof m === 'string') : [],
      input: amounts(r.input),
      output: amounts(r.output),
    })),
    disclaimer: toNullableString(d.disclaimer),
  };
}

const unreadable = (message: string) => new CardanoLinkApiError(500, message);

function nonEmptyText(value: unknown): string {
  if (typeof value !== 'string' || value === '') throw unreadable('The inference balance could not be read.');
  return value;
}

function wholeSeries(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw unreadable('The inference balance could not be read.');
  }
  return value;
}

/** A row that is not a linked key is a fault: hiding it would hide a link. */
function ownerKey(value: unknown): LinkedOwnerKey {
  const k = asObject(value);
  if (typeof k.key_hash !== 'string' || !KEY_HASH.test(k.key_hash)) {
    throw unreadable('The linked wallets could not be read.');
  }
  return { keyHash: k.key_hash, linkedAt: toNullableString(k.linked_at) };
}

/** GET /inference-balance/owner-keys (Bearer): the linked payment keys, oldest first. */
export async function getLinkedOwnerKeys(): Promise<LinkedOwnerKey[]> {
  const response = await makeAuthenticatedRequest(`${API_BASE_URL}/inference-balance/owner-keys`);
  if (response.status === 404) return [];
  const keys = asObject(await readJson(response)).owner_keys;
  if (!Array.isArray(keys)) throw unreadable('The linked wallets could not be read.');
  return keys.map(ownerKey);
}

/** POST /auth/wallet/cardano/owner/nonce (Bearer): the message the payment key signs. */
export async function requestOwnerLinkNonce(address: string, notUsCaPerson = false): Promise<CardanoLinkNonce> {
  const response = await makeAuthenticatedRequest(`${API_BASE_URL}/auth/wallet/cardano/owner/nonce`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, not_us_ca_person: notUsCaPerson }),
  });
  const d = asObject(await readJson(response));
  if (typeof d.message !== 'string' || d.message === '') {
    throw new CardanoLinkApiError(500, 'The link message was missing from the response.');
  }
  return {
    nonce: String(d.nonce ?? ''),
    message: d.message,
    payload_hex: typeof d.payload_hex === 'string' && /^[0-9a-f]+$/i.test(d.payload_hex) ? d.payload_hex : null,
    expires_at: toNullableString(d.expires_at),
  };
}

/** POST /auth/wallet/cardano/owner/link (Bearer): CIP-30 signData output (COSE_Sign1 + COSE_Key hex). */
export async function linkOwnerKey(input: {
  address: string;
  signature: string;
  key: string;
  notUsCaPerson?: boolean;
}): Promise<LinkedOwnerKey> {
  const response = await makeAuthenticatedRequest(`${API_BASE_URL}/auth/wallet/cardano/owner/link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      address: input.address,
      signature: input.signature,
      key: input.key,
      not_us_ca_person: input.notUsCaPerson ?? false,
    }),
  });
  // No key in the answer is treated as a failed link, never shown as success.
  const answer = asObject(await readJson(response)).owner_key; // a refusal is thrown here, as sent
  try {
    return ownerKey(answer);
  } catch {
    throw new Error('The link was not confirmed');
  }
}

/** DELETE /inference-balance/owner-keys/{key_hash} (Bearer). */
export async function unlinkOwnerKey(keyHash: string): Promise<void> {
  if (!KEY_HASH.test(keyHash)) throw new CardanoLinkApiError(400, 'invalid_key_hash');
  const response = await makeAuthenticatedRequest(`${API_BASE_URL}/inference-balance/owner-keys/${keyHash}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const { message, code } = await extractErrorDetail(response);
    throw new CardanoLinkApiError(response.status, message, code);
  }
}

/** Short, user-facing copy for a failed link. */
export function describeOwnerLinkError(error: unknown): string {
  if (cardanoLinkRefusalOf(error) || isPaymentMethodRequired(error)) return describeCardanoLinkError(error);
  if (error instanceof CardanoLinkApiError) {
    if (error.status === 404) return 'Wallet linking is not available for this account yet.';
    if (error.detail === 'hashed_payload_unsupported') {
      return 'This wallet signed a shortened form of the message, which cannot be checked. Hardware wallets often do this. Use a software wallet that holds the same key.';
    }
    if (error.status === 409) return 'This wallet is linked to another Gatewayz account. Unlink it there first.';
    if (error.status === 422) {
      return 'This address cannot be linked. Use a regular Cardano wallet on the right network (not a script address).';
    }
    return describeCardanoLinkError(error);
  }
  return 'Something went wrong. Please try again.';
}

/** Short, user-facing copy for a failed unlink. */
export function describeOwnerUnlinkError(error: unknown): string {
  if (error instanceof CardanoLinkApiError) {
    if (error.status === 403) return 'Sign in to Gatewayz again, then unlink your wallet. API keys cannot unlink wallets.';
    if (error.status === 404) return 'This wallet is no longer linked to your account.';
    if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.';
    if (error.status === 503) return 'Unlinking is temporarily unavailable. Please try again shortly.';
  }
  return 'Something went wrong. Please try again.';
}
