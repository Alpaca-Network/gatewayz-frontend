// User-facing copy for the inference balance page. Rules, checked by
// __tests__/language.test.ts: the product is "inference balance"; no copy
// here promises an amount, a rate or a date, or describes the balance as
// money. The backend's disclaimer is shown as sent and is not written here.
// FIRST DRAFT: the wording needs Joaquim's word before the page is switched on.

export const PAGE_PATH = '/settings/inference-balance';
/** Where a payment method is added: buying credits on Settings > Credits. */
export const ADD_PAYMENT_METHOD_PATH = '/settings/credits#buy-credits';

export const PAGE_TITLE = 'Inference balance';
export const PAGE_DESCRIPTION =
  'Tokens of AI usage earned by your Gatewayz Vault positions. They pay for part of each request you make.';

// The balance.
export const BALANCE_TITLE = 'Your balance';
export const BALANCE_LOAD_FAILED = 'Your inference balance could not be loaded. Try again.';
export const BALANCE_OFF = 'Inference balance is not switched on for this account yet.';
export const BALANCE_NONE = 'No inference balance yet. It appears here once a linked wallet’s position has earned some.';
export const COL_MODEL = 'Model';
export const COL_SERIES = 'Series';
export const COL_INPUT = 'Input tokens';
export const COL_OUTPUT = 'Output tokens';
export const IN_USE = 'in use';
export const ACCOUNT_ID_LABEL = 'Your account identifier';
export const ACCOUNT_ID_HELP = 'A vault position that names this identifier sends its usage to this account.';
export const COPY_ACCOUNT_ID = 'Copy account identifier';
export const ACCOUNT_ID_COPIED = 'Account identifier copied';

/** "99%" from 9900, "99.5%" from 9950. Whole-number arithmetic only. */
export function formatShare(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const rest = bps % 100;
  return rest === 0 ? `${whole}%` : `${whole}.${String(rest).padStart(2, '0').replace(/0$/, '')}%`;
}

export function shareLine(bps: number): string {
  return `Your inference balance pays for up to ${formatShare(bps)} of the tokens of a request. The rest is charged to your paid balance.`;
}

/** "1,234,567" from "1234567". Works on the digits, so no amount is ever rounded. */
export function formatTokens(amount: string): string {
  return amount.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Linked wallets.
export const LINKED_TITLE = 'Linked wallets';
export const LINKED_NONE = 'No wallet linked yet.';
export const LINKED_LOAD_FAILED = 'Your linked wallets could not be loaded. Try again.';
export const LINKED_SINCE = 'Linked';
export const LINKED_WAIT_NOTE =
  'Usage from a newly linked wallet starts to be added after a waiting period. Unlinking and linking again starts that period again.';
export const KEY_LABEL = 'Wallet key';
export const UNLINK = 'Unlink';
export const UNLINK_TITLE = 'Unlink this wallet?';
export const UNLINK_BODY =
  'Usage earned by this wallet’s positions will no longer be added to this account. What was already added stays.';
export const UNLINKED = 'Wallet unlinked';
export const UNLINK_FAILED = 'Could not unlink wallet';
export const CANCEL = 'Cancel';

// Linking.
export const LINK_TITLE = 'Link a wallet';
export const LINK_ANOTHER_TITLE = 'Link another wallet';
export const WALLET_SAFETY_NOTE =
  'Linking asks your wallet to sign one message. It sends no transaction and moves no funds.';
export const STEP_CHOOSE = 'Choose your wallet';
export const STEP_CONFIRM = 'Confirm and sign';
// The message names the Gatewayz account by its number, which this page is
// not sent, so the page cannot show it: the user is told where to read it.
export const READ_BEFORE_SIGNING =
  'Your wallet will show the message before you sign. It names a Gatewayz account number and the address above. Sign only if both are yours.';
export const NETWORK_NOTE_MAINNET = 'Your wallet must be on Cardano mainnet.';
export const NETWORK_NOTE_PREPROD = 'Your wallet must be on the Cardano preprod testnet.';
export const DETECTING = 'Looking for Cardano wallets in this browser…';
export const NO_WALLETS_TITLE = 'No Cardano wallet found';
export const NO_WALLETS_BODY =
  'Install a Cardano wallet extension such as Eternl, Lace or Vespr, then check again. On a phone, open this page in your wallet app’s browser.';
export const CHECK_AGAIN = 'Check again';
export const CONNECTING = 'Connecting…';
export const CONNECTED_AS = 'Connected address';
export const SAME_ADDRESS_NOTE = 'Link the address that holds your vault position. A wallet set to use many addresses may show another one here.';
export const USE_ANOTHER_WALLET = 'Use another wallet';
/** The backend's attestation wording (eligibility.py ATTESTATION_TEXT), verbatim. */
export const ATTESTATION_LABEL = 'I am not a resident or citizen of the United States or Canada.';
export const SIGN_AND_LINK = 'Sign and link';
export const SIGNING = 'Check your wallet…';
export const LINKED_OK = 'Wallet linked';
export const LINK_FAILED = 'Could not link wallet';

// Refusals.
export const PAYMENT_METHOD_TITLE = 'Add a payment method first';
export const PAYMENT_METHOD_BODY =
  'Part of each request is always charged to you, so a payment method is needed before you link a wallet. Buy credits with a card, then try again.';
export const PAYMENT_METHOD_CTA = 'Add a payment method';
export const REGION_TITLE = 'Not available in your region';

/** "ab12cd34…ef567890": enough to recognise a key. */
export function shortKey(keyHash: string): string {
  return keyHash.length <= 20 ? keyHash : `${keyHash.slice(0, 8)}…${keyHash.slice(-8)}`;
}

/** "Nov 27, 2026", or '' when the date is missing or unreadable. */
export function formatLinkedDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
