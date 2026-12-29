// Whether this account has done what a deposit needs first. The states come
// from the service; this only reads them in order. Anything not "done" blocks:
// a step the service has not confirmed is never taken as passed.
import type { Onboarding } from './types';

export type NotReady = 'eligibility' | 'terms' | 'wallet' | 'verification';

/**
 * The first thing still missing before `amountMicros` can be deposited, or
 * null when nothing is. Verification is asked only above the service's
 * threshold; pass null for the amount when none is entered yet.
 */
export function notReadyFor(onboarding: Pick<Onboarding, 'steps' | 'verificationAboveMicros'>, amountMicros: string | null): NotReady | null {
  const { steps } = onboarding;
  if (steps.eligible !== 'done') return 'eligibility';
  if (steps.terms !== 'done') return 'terms';
  if (steps.wallet !== 'done') return 'wallet';
  if (
    amountMicros !== null &&
    BigInt(amountMicros) > BigInt(onboarding.verificationAboveMicros) &&
    steps.verification !== 'done'
  ) {
    return 'verification';
  }
  return null;
}
