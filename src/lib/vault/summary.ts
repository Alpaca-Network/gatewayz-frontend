// The four figures at the top of the Vault page, worked out from the
// account's positions and the vaults they are in. Pure: no fetching, no
// clock of its own.
import { addAmounts } from './amounts';
import type { Position, Vault } from './types';

export interface VaultSummary {
  depositedMicros: string;
  /** What the account's positions earned in the last finished cycle. */
  lastCycleYieldMicros: string;
  /**
   * The share of yield taken as AI. Null when the account has no position,
   * or when its positions do not all use the same share.
   */
  inferenceBps: number | null;
  /** True when positions use different shares, so no single figure is right. */
  mixedShares: boolean;
  /** When the next cycle ends for a vault the account is in (ISO 8601). */
  nextCycleEndsAt: string | null;
}

export function summarize(positions: Position[], vaults: Vault[]): VaultSummary {
  const shares = new Set(positions.map((p) => p.inferenceBps));
  const held = new Set(positions.map((p) => p.vaultId));
  const ends = vaults
    .filter((v) => held.has(v.id) && v.cycleEndsAt !== null)
    .map((v) => v.cycleEndsAt as string)
    .filter((iso) => !Number.isNaN(Date.parse(iso)))
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    depositedMicros: addAmounts(...positions.map((p) => p.principalMicros)),
    lastCycleYieldMicros: addAmounts(...positions.map((p) => p.lastCycleYieldMicros)),
    inferenceBps: shares.size === 1 ? positions[0].inferenceBps : null,
    mixedShares: shares.size > 1,
    nextCycleEndsAt: ends[0] ?? null,
  };
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
}

/**
 * The time from `now` to `iso` in whole days, hours and minutes (never less
 * than one minute). Null when the time has passed, is missing or cannot be
 * read: the caller says so in words.
 */
export function timeLeftParts(iso: string | null, now: number): TimeLeft | null {
  if (!iso) return null;
  const end = Date.parse(iso);
  if (Number.isNaN(end) || end <= now) return null;
  const minutes = Math.max(Math.floor((end - now) / 60_000), 1);
  return { days: Math.floor(minutes / 1_440), hours: Math.floor((minutes % 1_440) / 60), minutes: minutes % 60 };
}

/** The same time as "2d 4h", "4h 10m" or "10m", for the eye. */
export function timeLeft(iso: string | null, now: number): string | null {
  const left = timeLeftParts(iso, now);
  if (!left) return null;
  if (left.days > 0) return `${left.days}d ${left.hours}h`;
  if (left.hours > 0) return `${left.hours}h ${left.minutes}m`;
  return `${left.minutes}m`;
}
