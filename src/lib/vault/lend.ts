// The figures a lender sees before lending. Pure, whole numbers only.
import type { LendingPool } from './types';

const BPS = BigInt(10_000);
const ZERO = BigInt(0);

/**
 * The share of the vault that is lent out, in basis points, rounded UP: a
 * lender is never shown less lent than is. Null when the vault holds nothing.
 */
export function lentShareBps(pool: Pick<LendingPool, 'lentOutMicros'>, totalDepositsMicros: string): number | null {
  const total = BigInt(totalDepositsMicros);
  if (total === ZERO) return null;
  const lent = BigInt(pool.lentOutMicros);
  return Number((lent * BPS + total - BigInt(1)) / total);
}

/** Whether borrowing has reached the cap on the share lent. */
export function atLentCap(pool: Pick<LendingPool, 'lentOutMicros' | 'lentCapBps'>, totalDepositsMicros: string): boolean {
  const share = lentShareBps(pool, totalDepositsMicros);
  return share !== null && share >= pool.lentCapBps;
}
