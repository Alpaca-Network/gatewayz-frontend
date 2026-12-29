import { summarize, timeLeft } from '../summary';
import type { Position, Vault } from '../types';

const A = '0a'.repeat(16);
const B = '0b'.repeat(16);
const NOW = Date.parse('2027-01-10T00:00:00Z');

const vault = (id: string, cycleEndsAt: string | null): Vault => ({
  id,
  name: id,
  kind: 'deposit',
  curator: 'c',
  risk: null,
  pastYield: null,
  lastCycleRate: null,
  depositAsset: 'USDM',
  status: 'open',
  strategy: 's',
  totalDepositsMicros: '0',
  capMicros: null,
  minDepositMicros: '0',
  fees: { aiBps: 0, creatorBps: 0, keeperFeeMicros: '0', redemptionBps: 0 },
  cycle: 1,
  cycleEndsAt,
});

const position = (vaultId: string, principal: string, inferenceBps: number, lastYield = '0'): Position => ({
  id: `${vaultId}-${principal}`,
  vaultId,
  principalMicros: principal,
  inferenceBps,
  model: null,
  inputShareBps: 7500,
  status: 'active',
  lockedMicros: '0',
  withdrawingMicros: '0',
  carriedMicros: '0',
  lastCycleYieldMicros: lastYield,
  openedAt: null,
});

describe('summarize', () => {
  it('adds deposits and last yields exactly, beyond what a Number holds', () => {
    const summary = summarize(
      [position(A, '9007199254740993', 10000, '5'), position(B, '1', 10000, '7')],
      [vault(A, null), vault(B, null)],
    );
    expect(summary.depositedMicros).toBe('9007199254740994');
    expect(summary.lastCycleYieldMicros).toBe('12');
  });

  it('gives one AI share only when every position uses the same one', () => {
    expect(summarize([position(A, '1', 2500), position(B, '1', 2500)], [])).toMatchObject({ inferenceBps: 2500, mixedShares: false });
    expect(summarize([position(A, '1', 2500), position(B, '1', 10000)], [])).toMatchObject({ inferenceBps: null, mixedShares: true });
  });

  it('an account with no position has zeros and no share, and is not "mixed"', () => {
    expect(summarize([], [vault(A, '2027-01-12T00:00:00Z')])).toEqual({
      depositedMicros: '0',
      lastCycleYieldMicros: '0',
      inferenceBps: null,
      mixedShares: false,
      nextCycleEndsAt: null,
    });
  });

  it('takes the next cycle end from the vaults the account is in, the soonest first', () => {
    const vaults = [vault(A, '2027-01-14T00:00:00Z'), vault(B, '2027-01-12T00:00:00Z'), vault('0c'.repeat(16), '2027-01-11T00:00:00Z')];
    expect(summarize([position(A, '1', 0), position(B, '1', 0)], vaults).nextCycleEndsAt).toBe('2027-01-12T00:00:00Z');
    expect(summarize([position(A, '1', 0)], vaults).nextCycleEndsAt).toBe('2027-01-14T00:00:00Z');
  });

  it('ignores an end time that cannot be read', () => {
    expect(summarize([position(A, '1', 0)], [vault(A, 'soon')]).nextCycleEndsAt).toBeNull();
  });
});

describe('timeLeft', () => {
  it.each([
    ['2027-01-12T04:00:00Z', '2d 4h'],
    ['2027-01-11T00:00:00Z', '1d 0h'],
    ['2027-01-10T04:10:00Z', '4h 10m'],
    ['2027-01-10T00:10:59Z', '10m'],
    ['2027-01-10T00:00:20Z', '1m'],
  ])('until %s is %s', (iso, text) => {
    expect(timeLeft(iso, NOW)).toBe(text);
  });

  it.each([null, 'soon', '2027-01-10T00:00:00Z', '2027-01-09T00:00:00Z'])('has nothing to say for %p', (iso) => {
    expect(timeLeft(iso, NOW)).toBeNull();
  });
});
