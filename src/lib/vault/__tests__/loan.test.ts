import { borrowLimitMicros, debtShareBps, healthOf, leftAfterInterestMicros, previewDraw, roomToBorrowMicros } from '../loan';
import type { LoanTerms } from '../types';

const TERMS: LoanTerms = { limitBps: 8000, autoRepayBps: 8500, penaltyBps: 100, closeBps: 7000, warnAtBps: [8200, 8400], interestBps: 1200 };
const LOAN = { pledgedMicros: '100000000000', debtMicros: '10000000000', terms: TERMS };

describe('debtShareBps', () => {
  it.each([
    ['10000000000', '100000000000', 1000],
    ['0', '100000000000', 0],
    ['1', '100000000000', 1], // rounded up: any debt shows
    ['81999999999', '100000000000', 8200], // rounded up onto the warning line
    ['100000000000', '100000000000', 10000],
    ['150000000000', '100000000000', 15000],
  ])('%s owed on %s is %i', (debt, pledged, share) => {
    expect(debtShareBps(debt, pledged)).toBe(share);
  });

  it('refuses a loan backed by nothing', () => {
    expect(() => debtShareBps('1', '0')).toThrow(RangeError);
  });
});

describe('healthOf', () => {
  it.each([
    [0, 'safe'],
    [6999, 'safe'],
    [7000, 'close'],
    [8199, 'close'],
    [8200, 'warning'],
    [8499, 'warning'],
    [8500, 'at_line'],
    [12000, 'at_line'],
  ])('%i is %s', (share, word) => {
    expect(healthOf(share, TERMS)).toBe(word);
  });

  it('reads the lines from the terms, not from this app', () => {
    expect(healthOf(5000, { ...TERMS, closeBps: 4000, warnAtBps: [5000] })).toBe('warning');
  });
});

describe('the limit and the room', () => {
  it('the limit is the pledge times the limit share, rounded down', () => {
    expect(borrowLimitMicros(LOAN)).toBe('80000000000');
    expect(borrowLimitMicros({ pledgedMicros: '9', terms: TERMS })).toBe('7');
  });

  it('the room is the limit less the debt, never below zero', () => {
    expect(roomToBorrowMicros(LOAN)).toBe('70000000000');
    expect(roomToBorrowMicros({ ...LOAN, debtMicros: '90000000000' })).toBe('0');
  });
});

describe('previewDraw', () => {
  it('shows the debt and its share after the draw', () => {
    expect(previewDraw(LOAN, '5000000000')).toEqual({ debtAfterMicros: '15000000000', shareAfterBps: 1500, healthAfter: 'safe', allowed: true });
  });

  it('allows a draw up to the limit exactly, and not one micro more', () => {
    expect(previewDraw(LOAN, '70000000000')).toMatchObject({ allowed: true, shareAfterBps: 8000, healthAfter: 'close' });
    expect(previewDraw(LOAN, '70000000001')).toMatchObject({ allowed: false });
  });

  it('a draw of nothing is not a draw', () => {
    expect(previewDraw(LOAN, '0').allowed).toBe(false);
  });
});

describe('leftAfterInterestMicros', () => {
  it('is the yield less the interest, never below zero', () => {
    expect(leftAfterInterestMicros({ yieldMicros: '109590000', interestMicros: '16440000' })).toBe('93150000');
    expect(leftAfterInterestMicros({ yieldMicros: '5', interestMicros: '9' })).toBe('0');
  });
});
