// How much of a deposit can be withdrawn now. Pure, whole numbers only.
import type { Position } from './types';

const ZERO = BigInt(0);

type Parts = Pick<Position, 'principalMicros' | 'lockedMicros' | 'withdrawingMicros'>;

/** The deposit less what backs a loan and what is already being withdrawn. Never below zero. */
export function freeToWithdrawMicros(position: Parts): string {
  const free = BigInt(position.principalMicros) - BigInt(position.lockedMicros) - BigInt(position.withdrawingMicros);
  return (free > ZERO ? free : ZERO).toString();
}

export type WithdrawProblem = 'empty' | 'above_free';

/** Why this amount cannot be withdrawn, or null when it can. `amountMicros` is null for unreadable input. */
export function withdrawProblem(amountMicros: string | null, position: Parts): WithdrawProblem | null {
  if (amountMicros === null || BigInt(amountMicros) === ZERO) return 'empty';
  if (BigInt(amountMicros) > BigInt(freeToWithdrawMicros(position))) return 'above_free';
  return null;
}
