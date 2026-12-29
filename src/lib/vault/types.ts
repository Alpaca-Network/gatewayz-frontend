// What the vault dashboard shows, as the screens use it.
//
// Shaped by PRD 7.4 (Gatewayz Vault) and the API list in PRD 7.12. The API
// itself is not built yet; `api.ts` holds the one place that would change if
// its field names turn out different.
//
// Every dollar figure is millionths of a dollar as a string of digits (see
// amounts.ts). Every share is whole basis points.

/** `planned`: announced, not open yet. It takes no deposit and has no cycles. */
export type VaultStatus = 'open' | 'paused' | 'closed' | 'planned';

/** How a vault labels its own risk. Set by the vault's terms, never computed here. */
export type VaultRisk = 'lower' | 'medium' | 'higher';

/** What a depositor does with a vault: deposit into it, or lend through it. */
export type VaultKind = 'deposit' | 'lend';

export interface VaultFees {
  /** Taken from yield when it becomes AI balance. */
  aiBps: number;
  /** The vault creator's share of each cycle's yield. */
  creatorBps: number;
  /** Paid to whoever runs the cycle, per cycle. */
  keeperFeeMicros: string;
  /** Taken in kind when inference tokens are redeemed (PRD RED-8). */
  redemptionBps: number;
}

export interface Vault {
  id: string;
  name: string;
  kind: VaultKind;
  /** Who set the vault up and proposes its changes. */
  curator: string;
  /** The vault's own risk label; null when it has not published one. */
  risk: VaultRisk | null;
  /**
   * What past cycles paid, as a yearly rate in basis points, and how many
   * cycles that covers. A past result: always shown as one. Null until the
   * vault has finished a cycle.
   */
  pastYield: { bps: number; cycles: number } | null;
  /**
   * What the last finished cycle paid on a deposit of `perMicros`. The base
   * of every estimate on screen, and shown beside it. Null before the first cycle.
   */
  lastCycleRate: { yieldMicros: string; perMicros: string } | null;
  /** The stablecoin deposited, by its ticker. */
  depositAsset: string;
  status: VaultStatus;
  /** Since when a paused vault has been paused (ISO 8601); null for any other status, or when not sent. */
  pausedSince: string | null;
  /** One line on where deposits are put to work. Never a promised rate. */
  strategy: string;
  totalDepositsMicros: string;
  /** The most the vault accepts in total; null when it has no cap. */
  capMicros: string | null;
  minDepositMicros: string;
  fees: VaultFees;
  /** The cycle now running, and when it ends (ISO 8601). */
  cycle: number;
  cycleEndsAt: string | null;
}

/** One finished cycle of a vault, as published (PRD TRN-1). */
export interface CycleResult {
  cycle: number;
  closedAt: string | null;
  /** Yield measured on chain for the cycle. */
  yieldMicros: string;
  /** The part that became inference balance. */
  creditedAsUsageMicros: string;
  /** The part claimable in the deposit asset. */
  paidAsCashMicros: string;
  /** The root every depositor can recompute their line against. */
  root: string;
  /** Whether the independent watcher has signed this result (PRD VLT-8). */
  watcherSigned: boolean;
}

/** The lending side of a credit vault. Every figure comes from the service, never from this app. */
export interface LendingPool {
  /** Lent to borrowers now. Never more than the vault holds. */
  lentOutMicros: string;
  /** What lenders could withdraw now. Never more than what is not lent out. */
  availableNowMicros: string;
  /** Withdrawals already asked for and waiting for borrowers to repay. */
  queuedWithdrawalsMicros: string;
  insuranceFundMicros: string;
  /** Borrowing stops above this share lent, so lenders keep room to leave. */
  lentCapBps: number;
  /** The share of borrowers' interest that goes to the insurance fund. */
  interestToFundBps: number;
}

export interface VaultDetail extends Vault {
  /** Finished cycles, newest first. */
  cycles: CycleResult[];
  /** The lending figures of a credit vault; null for every other vault. */
  pool: LendingPool | null;
}

export type PositionStatus = 'active' | 'withdrawing';

export interface Position {
  id: string;
  vaultId: string;
  principalMicros: string;
  /** The share of this position's yield taken as AI usage (PRD VLT-2). */
  inferenceBps: number;
  /** The model that usage is for; null while nothing is taken as usage. */
  model: string | null;
  /** Of the usage, the share taken as input tokens (PRD VLT-3). */
  inputShareBps: number;
  status: PositionStatus;
  /** The part that must stay behind because it backs a loan; "0" with no loan. */
  lockedMicros: string;
  /** Requested and not yet paid out; "0" when no withdrawal is open. */
  withdrawingMicros: string;
  /** Yield below the smallest payout, carried to the next cycle (PRD VLT-15). */
  carriedMicros: string;
  /** What this position earned in the last finished cycle; "0" before its first. */
  lastCycleYieldMicros: string;
  openedAt: string | null;
}

/**
 * One model's AI balance as a person reads it (PRD PLT-10): roughly how many
 * requests it pays for and how long it lasts at the account's current use.
 * Both are estimates made by the service and are shown as estimates.
 */
export interface AiBalance {
  model: string;
  approxRequests: string;
  /** Null when the account has no recent use to estimate from. */
  daysLeft: number | null;
  /** How full the balance is against its recent high, for the bar. */
  fullBps: number;
  /** The service marks a balance that is about to run out. */
  low: boolean;
}

/** A model the AI share can be for, with the service's estimate of what a dollar buys. */
export interface VaultModel {
  id: string;
  name: string;
  /** Roughly how many requests one dollar pays for; null when there is no estimate. */
  approxRequestsPerDollar: string | null;
}

export type StepState = 'done' | 'next' | 'later' | 'not_needed';

/** The six steps of getting started, in order. */
export const ONBOARDING_STEPS = ['eligible', 'terms', 'wallet', 'verification', 'first_deposit', 'first_use'] as const;
export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];

export interface Onboarding {
  /** One state per step, for every step. */
  steps: Record<OnboardingStepKey, StepState>;
  /** When the terms were accepted and which version; null until they are. */
  terms: { acceptedAt: string; version: string } | null;
  /** The linked wallet, shortened by the service ("addr1...9k4f"); null until one is linked. */
  wallet: string | null;
  /** Deposits above this need business verification. From the service, never fixed here. */
  verificationAboveMicros: string;
  /** How long a newly linked wallet waits before its first credit. */
  walletWaitHours: number;
  /** Whether this member may do the money steps (owner or finance). */
  canMoveMoney: boolean;
}

/** The rules of a loan. Every figure comes from the lending terms, never from this app. */
export interface LoanTerms {
  /** The most that can be borrowed, as a share of the pledged deposit. */
  limitBps: number;
  /** At this share the deposit repays the whole loan by itself. */
  autoRepayBps: number;
  /** The penalty taken when that happens. */
  penaltyBps: number;
  /** From this share the loan is "getting close". */
  closeBps: number;
  /** The shares at which a warning is sent, lowest first. The first one starts "warning". */
  warnAtBps: number[];
  /** Yearly interest. */
  interestBps: number;
}

export interface Loan {
  pledgedMicros: string;
  /** Always dollars, never AI. "0" when nothing is owed. */
  debtMicros: string;
  terms: LoanTerms;
  /** Whether yield from the pledged deposit pays the interest. */
  interestFromYield: boolean;
  /** The last finished cycle: what the pledged deposit earned and the interest charged. */
  lastCycle: { yieldMicros: string; interestMicros: string } | null;
}

export const ROLES = ['owner', 'finance', 'developer', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

export interface Member {
  id: string;
  name: string;
  role: Role;
}

/** One line of the audit log: a financial action somebody took. */
export interface AuditEntry {
  id: string;
  at: string;
  /** Who did it, by name. */
  actor: string;
  /** What was done, in the service's own words. */
  action: string;
  /** Null when the action moved no money. */
  amountMicros: string | null;
}

/** Where the dashboard reads from. One implementation per data source. */
export interface VaultSource {
  listVaults(): Promise<Vault[]>;
  /** Null when no vault has this id. */
  getVault(id: string): Promise<VaultDetail | null>;
  /** The signed-in account's positions, across vaults. */
  listPositions(): Promise<Position[]>;
  /** The signed-in account's AI balances, one per model. */
  listAiBalances(): Promise<AiBalance[]>;
  /** The models an AI share can be for. */
  listModels(): Promise<VaultModel[]>;
  getOnboarding(): Promise<Onboarding>;
  /** Null when the account has no loan. */
  getLoan(): Promise<Loan | null>;
  listMembers(): Promise<Member[]>;
  /** The signed-in member's own role in the organization. */
  getMe(): Promise<{ role: Role }>;
  /** The most recent financial actions, newest first. */
  listAudit(): Promise<AuditEntry[]>;
}
