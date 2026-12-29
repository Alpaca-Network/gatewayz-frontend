// What the vault dashboard shows, as the screens use it.
//
// Shaped by PRD 7.4 (Gatewayz Vault) and the API list in PRD 7.12. The API
// itself is not built yet; `api.ts` holds the one place that would change if
// its field names turn out different.
//
// Every dollar figure is millionths of a dollar as a string of digits (see
// amounts.ts). Every share is whole basis points.

export type VaultStatus = 'open' | 'paused' | 'closed';

export interface VaultFees {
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
  /** Who set the vault up and proposes its changes. */
  curator: string;
  /** The stablecoin deposited, by its ticker. */
  depositAsset: string;
  status: VaultStatus;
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

export interface VaultDetail extends Vault {
  /** Finished cycles, newest first. */
  cycles: CycleResult[];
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
  /** Requested and not yet paid out; "0" when no withdrawal is open. */
  withdrawingMicros: string;
  /** Yield below the smallest payout, carried to the next cycle (PRD VLT-15). */
  carriedMicros: string;
  openedAt: string | null;
}

/** Where the dashboard reads from. One implementation per data source. */
export interface VaultSource {
  listVaults(): Promise<Vault[]>;
  /** Null when no vault has this id. */
  getVault(id: string): Promise<VaultDetail | null>;
  /** The signed-in account's positions, across vaults. */
  listPositions(): Promise<Position[]>;
}
