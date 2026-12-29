// A loan's health, worked out from the loan and its terms. Pure, whole
// numbers only. Where rounding is needed it goes against the borrower's
// comfort: the debt share is rounded UP and the room to borrow DOWN, so the
// screen never looks safer than the loan is.
import type { Loan, LoanTerms } from './types';

const BPS = BigInt(10_000);
const ZERO = BigInt(0);

export type LoanHealth = 'safe' | 'close' | 'warning' | 'at_line';

/** The debt as a share of the pledged deposit, in basis points, rounded up. Can exceed 10,000. */
export function debtShareBps(debtMicros: string, pledgedMicros: string): number {
  const pledged = BigInt(pledgedMicros);
  if (pledged === ZERO) throw new RangeError('debtShareBps: nothing pledged');
  const share = (BigInt(debtMicros) * BPS + pledged - BigInt(1)) / pledged;
  return Number(share > BigInt(1_000_000) ? BigInt(1_000_000) : share);
}

/**
 * The word for a debt share: the first warning line starts "warning", and at
 * the automatic repayment line it is no longer a warning but the line itself.
 */
export function healthOf(shareBps: number, terms: LoanTerms): LoanHealth {
  if (shareBps >= terms.autoRepayBps) return 'at_line';
  if (shareBps >= terms.warnAtBps[0]) return 'warning';
  if (shareBps >= terms.closeBps) return 'close';
  return 'safe';
}

/** The most that may be owed in total: the pledged deposit times the limit, rounded down. */
export function borrowLimitMicros(loan: Pick<Loan, 'pledgedMicros' | 'terms'>): string {
  return ((BigInt(loan.pledgedMicros) * BigInt(loan.terms.limitBps)) / BPS).toString();
}

/** How much more can be borrowed. Never below zero. */
export function roomToBorrowMicros(loan: Pick<Loan, 'pledgedMicros' | 'debtMicros' | 'terms'>): string {
  const room = BigInt(borrowLimitMicros(loan)) - BigInt(loan.debtMicros);
  return (room > ZERO ? room : ZERO).toString();
}

export interface DrawPreview {
  debtAfterMicros: string;
  shareAfterBps: number;
  healthAfter: LoanHealth;
  /** False when the draw is nothing, or would take the debt past the limit. */
  allowed: boolean;
}

/** What drawing `drawMicros` more would do. Nothing is sent: this is arithmetic for the form. */
export function previewDraw(loan: Pick<Loan, 'pledgedMicros' | 'debtMicros' | 'terms'>, drawMicros: string): DrawPreview {
  const draw = BigInt(drawMicros);
  const debtAfter = BigInt(loan.debtMicros) + draw;
  const shareAfterBps = debtShareBps(debtAfter.toString(), loan.pledgedMicros);
  return {
    debtAfterMicros: debtAfter.toString(),
    shareAfterBps,
    healthAfter: healthOf(shareAfterBps, loan.terms),
    allowed: draw > ZERO && draw <= BigInt(roomToBorrowMicros(loan)),
  };
}

/** What the last cycle's yield left after interest, when the yield pays it. Never below zero. */
export function leftAfterInterestMicros(lastCycle: NonNullable<Loan['lastCycle']>): string {
  const left = BigInt(lastCycle.yieldMicros) - BigInt(lastCycle.interestMicros);
  return (left > ZERO ? left : ZERO).toString();
}
