// Every word the vault dashboard shows, in one place, so it can be reviewed
// and changed without reading components. First draft: not yet reviewed.
//
// Rules for this file (vault PRD 7.13):
// - No yield rate is promised or implied. Past cycles are stated as past.
// - A figure that depends on an assumption says so beside it.

// The wording follows the key-screens design ("Gatewayz Vault and Lending: key
// screens"). Where the design shows a number that comes from a vault's terms
// (a cycle's length, a fee), the screen reads it from the data instead.

export const TITLE = 'Vault';
export const INTRO = 'Deposit stablecoins. Take the yield as AI usage, as cash, or both. Your deposit stays yours.';

// The menu
export const MENU_LABEL = 'Gatewayz';
export const SKIP_TO_CONTENT = 'Skip to the page';
/** The name of a browser tab, so each screen has its own. */
export const pageTitle = (screen: string) => `${screen} | Gatewayz`;
export const MENU_OVERVIEW = 'Overview';
export const MENU_MODELS = 'Models';
export const MENU_KEYS = 'API keys';
export const MENU_USAGE = 'Usage';
export const MENU_EARN = 'Earn and borrow';
export const MENU_VAULT = 'Vault';
export const MENU_LENDING = 'Lending';
export const MENU_BALANCES = 'AI balances';
export const MENU_STATEMENTS = 'Statements';
export const MENU_ORGANIZATION = 'Organization';
export const MENU_TEAM = 'Team and limits';
export const MENU_WALLETS = 'Wallets';

// The Vault page
export const NEW_DEPOSIT = 'New deposit';
export const GET_STARTED = 'Get started';
export const SUMMARY_LABEL = 'Your deposits';
export const TILE_DEPOSITED = 'Deposited';
export const TILE_DEPOSITED_NOTE = 'withdraw any time';
export const TILE_NOTHING_DEPOSITED = 'No deposit yet';
export const TILE_LAST_YIELD = 'Yield, last cycle';
export const TILE_LAST_YIELD_NOTE = 'Past result, not a promise';
export const TILE_AI_SHARE = 'Taken as AI';
export const TILE_AI_SHARE_MIXED = 'Mixed';
export const TILE_AI_SHARE_MIXED_NOTE = 'Your deposits use different shares';
export const TILE_AI_SHARE_NONE = 'Not set';
export const CHANGE_AI_SHARE = 'Change AI share';
export const TILE_NEXT_CYCLE = 'Next cycle';
export const TILE_NEXT_CYCLE_NOTE = 'Yield is paid when each cycle ends';
export const TILE_NEXT_CYCLE_UNKNOWN = 'Not scheduled';
/** The countdown in full words, for a screen reader: "2 days 4 hours". */
export const timeLeftInWords = (left: { days: number; hours: number; minutes: number }) => {
  const part = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (left.days > 0) return `${part(left.days, 'day', 'days')} ${part(left.hours, 'hour', 'hours')}`;
  if (left.hours > 0) return `${part(left.hours, 'hour', 'hours')} ${part(left.minutes, 'minute', 'minutes')}`;
  return part(left.minutes, 'minute', 'minutes');
};

export const VAULTS_TITLE = 'Vaults';
export const COL_DEPOSITS = 'Deposits';
export const COL_PAST_YIELD = 'Past yield';
export const COL_STATUS = 'Status';
export const COL_ACTION = 'Action';
export const NOT_OPEN_YET = 'Not open yet';
export const ACTION_DEPOSIT = 'Deposit';
export const ACTION_LEND = 'Lend';
export const RISK_LABEL = { lower: 'Lower risk', medium: 'Medium risk', higher: 'Higher risk' } as const;
export const VAULTS_FOOTNOTE =
  'Every dollar in each vault is shown on its page. Open a vault to see each finished cycle and to check your own result.';
export const curatedBy = (curator: string) => `Curated by ${curator}`;
export const ofCap = (deposits: string, cap: string) => `${deposits} of ${cap} cap`;
export const aYear = (rate: string) => `${rate} a year`;
export const lastCycles = (n: number) => (n === 1 ? 'last cycle' : `last ${n} cycles`);

export const AI_BALANCE_TITLE = 'Your AI balance';
export const AI_BALANCE_NONE = 'No AI balance yet. It is credited after your first cycle ends.';
export const AI_BALANCE_NOTE = 'Your API keys spend AI balance first, then your card. Nothing to change in your code.';
export const AI_BALANCE_NO_USE = 'No recent use to estimate how long this lasts.';
export const BORROW_CTA = 'Need more AI now? Borrow against your deposit';
export const aboutRequests = (n: string) => `about ${n} requests`;
/** How full a balance is, for a screen reader: the bar beside it says the same to the eye. */
export const balanceLevel = (share: string) => `${share} of its recent high`;
export const daysLeft = (n: number) => `About ${n} ${n === 1 ? 'day' : 'days'} left at your current use`;
export const daysLeftLow = (n: number) => `Low: about ${n} ${n === 1 ? 'day' : 'days'} left. Card is used after that.`;

export * from './copy-flows';

export const YOUR_DEPOSITS = 'Your deposits';
export const YOUR_DEPOSITS_INTRO = 'Each deposit, how its yield is taken, and its state.';

export const DEMO_TITLE = 'Example figures';
export const DEMO_BODY =
  'The vault service is not connected yet. Every vault, amount and date on these pages is made up to show the layout. Nothing here is a real balance or a forecast.';

export const LOADING = 'Loading';
export const LOADED = 'Loaded';
export const LOAD_FAILED_TITLE = 'This could not be loaded';
export const LOAD_FAILED_BODY = 'The vault service did not answer in a form this page can read. Nothing is shown rather than something that may be wrong. Please try again.';
export const TRY_AGAIN = 'Try again';
export const SCREEN_FAILED_TITLE = 'This screen could not be shown';
export const SCREEN_FAILED_BODY =
  'Something on this screen could not be drawn. Nothing was sent and no money moved. Try again, or go back to the list of vaults.';

export const NO_VAULTS_TITLE = 'No vaults yet';
export const NO_VAULTS_BODY = 'When a vault opens it is listed here.';
export const VAULT_NOT_FOUND_TITLE = 'No such vault';
export const VAULT_NOT_FOUND_BODY = 'No vault has this address. It may have been mistyped.';
export const BACK_TO_VAULTS = 'All vaults';
export const VIEW_VAULT = 'View vault';

export const STATUS_LABEL = { open: 'Open', paused: 'Paused', closed: 'Closed', planned: 'Coming' } as const;
export const STATUS_NOTE = {
  open: 'Accepting deposits.',
  paused: 'Not accepting deposits. Withdrawals still work.',
  closed: 'Closed to deposits. Withdrawals still work.',
  planned: 'Planned. Not open yet.',
} as const;

export const DEPOSITS = 'Deposited';
export const CAP = 'Vault limit';
export const NO_CAP = 'No limit';
export const MIN_DEPOSIT = 'Smallest deposit';
export const DEPOSIT_ASSET = 'Deposit in';
export const CURATOR = 'Curated by';
export const STRATEGY = 'Where deposits go';
export const CURRENT_CYCLE = 'Current cycle';
export const CYCLE_ENDS = 'Ends';
export const NOT_SET = 'Not set';

export const FEES_TITLE = 'Fees';
export const FEE_CREATOR = 'Vault creator';
export const FEE_CREATOR_NOTE = 'of each cycle’s yield';
export const FEE_KEEPER = 'Running the cycle';
export const FEE_KEEPER_NOTE = 'per cycle, from the yield';
export const FEE_REDEMPTION = 'Converting to AI balance';
export const FEE_REDEMPTION_NOTE = 'of the amount converted';

export const CYCLES_TITLE = 'Finished cycles';
export const CYCLES_NOTE = 'What each past cycle earned and where it went. Past cycles say nothing about future ones.';
export const NO_CYCLES = 'No cycle has finished yet.';
export const COL_CYCLE = 'Cycle';
export const COL_CLOSED = 'Closed';
export const COL_YIELD = 'Yield';
export const COL_AS_USAGE = 'As AI';
export const COL_AS_CASH = 'As cash';
export const COL_CHECK = 'Independent check';
export const COL_ROOT = 'Result root';
export const WATCHER_SIGNED = 'Agrees';
export const WATCHER_WAITING = 'Waiting';
export const ROOT_NOTE = 'The root is the fingerprint of a cycle’s published result. Anyone can recompute it with the open ledger tool.';

export const NO_POSITIONS_TITLE = 'No deposits yet';
export const NO_POSITIONS_BODY = 'When you deposit into a vault, the deposit is listed here.';
export const COL_POSITION = 'Deposit';
export const COL_VAULT = 'Vault';
export const COL_PRINCIPAL = 'Amount';
export const COL_TAKEN_AS_USAGE = 'AI share';
export const COL_MODEL = 'Model';
export const COL_STATE = 'State';
export const NO_MODEL = 'None';
export const POSITION_ACTIVE = 'Earning';
export const CARRIED_NOTE = 'carried to the next cycle';

export const positionWithdrawing = (amount: string) => `${amount} being withdrawn`;
export const inputSplit = (input: string, output: string) => `${input} input, ${output} output`;
export const cycleNumber = (n: number) => `Cycle ${n}`;
export const unknownVault = (id: string) => `Vault ${id.slice(0, 8)}`;
