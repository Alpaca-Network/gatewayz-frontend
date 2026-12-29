// What a deposit would have earned in the last finished cycle, and whether
// an amount can be deposited at all. Pure, whole numbers only, every
// division rounded DOWN so an estimate never overstates.
//
// An estimate is a past result scaled to an amount. It is never a forecast,
// and the screen always shows the cycle it is based on beside it.
import type { Vault, VaultModel } from './types';

const BPS = BigInt(10_000);
const MICROS_PER_DOLLAR = BigInt(1_000_000);
const ZERO = BigInt(0);

export interface DepositEstimate {
  /** What the amount would have earned in the last cycle, before the split. */
  yieldMicros: string;
  /** The part taken as AI, after the fee on it. */
  asAiMicros: string;
  /** The fee taken when yield becomes AI. */
  aiFeeMicros: string;
  /** The part left as cash. */
  asCashMicros: string;
  /** Roughly how many requests the AI part pays for; null with no estimate for the model. */
  approxRequests: string | null;
}

/** Null when the vault has no finished cycle to base an estimate on. */
export function estimateDeposit(
  amountMicros: string,
  vault: Pick<Vault, 'lastCycleRate' | 'fees'>,
  inferenceBps: number,
  model: Pick<VaultModel, 'approxRequestsPerDollar'> | null,
): DepositEstimate | null {
  if (!vault.lastCycleRate) return null;
  if (!Number.isInteger(inferenceBps) || inferenceBps < 0 || inferenceBps > 10_000) {
    throw new TypeError('estimateDeposit: not basis points');
  }
  const amount = BigInt(amountMicros);
  const yieldMicros = (amount * BigInt(vault.lastCycleRate.yieldMicros)) / BigInt(vault.lastCycleRate.perMicros);
  const toAi = (yieldMicros * BigInt(inferenceBps)) / BPS;
  const aiFee = (toAi * BigInt(vault.fees.aiBps)) / BPS;
  const asAi = toAi - aiFee;
  const perDollar = model?.approxRequestsPerDollar ?? null;
  return {
    yieldMicros: yieldMicros.toString(),
    asAiMicros: asAi.toString(),
    aiFeeMicros: aiFee.toString(),
    asCashMicros: (yieldMicros - toAi).toString(),
    approxRequests: perDollar === null ? null : ((asAi * BigInt(perDollar)) / MICROS_PER_DOLLAR).toString(),
  };
}

/** How much more the vault accepts; null when it has no cap. Never below zero. */
export function roomLeft(vault: Pick<Vault, 'capMicros' | 'totalDepositsMicros'>): string | null {
  if (vault.capMicros === null) return null;
  const room = BigInt(vault.capMicros) - BigInt(vault.totalDepositsMicros);
  return (room > ZERO ? room : ZERO).toString();
}

export type AmountProblem = 'not_open' | 'at_cap' | 'empty' | 'below_minimum' | 'above_room';

/** Why this amount cannot be deposited, or null when it can. `amountMicros` is null for unreadable input. */
export function amountProblem(
  amountMicros: string | null,
  vault: Pick<Vault, 'status' | 'minDepositMicros' | 'capMicros' | 'totalDepositsMicros'>,
): AmountProblem | null {
  if (vault.status !== 'open') return 'not_open';
  const room = roomLeft(vault);
  // A full vault takes no amount at all: say that, not "enter an amount".
  if (room === '0') return 'at_cap';
  if (amountMicros === null || BigInt(amountMicros) === ZERO) return 'empty';
  if (BigInt(amountMicros) < BigInt(vault.minDepositMicros)) return 'below_minimum';
  if (room !== null && BigInt(amountMicros) > BigInt(room)) return 'above_room';
  return null;
}
