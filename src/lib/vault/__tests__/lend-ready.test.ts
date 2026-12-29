import { atLentCap, lentShareBps } from '../lend';
import { notReadyFor } from '../ready';

describe('the share lent out', () => {
  it('is rounded up, so a lender never sees less lent than is', () => {
    expect(lentShareBps({ lentOutMicros: '650' }, '1000')).toBe(6500);
    expect(lentShareBps({ lentOutMicros: '1' }, '3')).toBe(3334);
    expect(lentShareBps({ lentOutMicros: '1' }, '9007199254740993')).toBe(1);
    expect(lentShareBps({ lentOutMicros: '0' }, '1000')).toBe(0);
  });

  it('is unknown for a vault that holds nothing', () => {
    expect(lentShareBps({ lentOutMicros: '0' }, '0')).toBeNull();
  });

  it('is at the cap from the cap itself, not one step past it', () => {
    expect(atLentCap({ lentOutMicros: '849', lentCapBps: 8500 }, '1000')).toBe(false);
    expect(atLentCap({ lentOutMicros: '850', lentCapBps: 8500 }, '1000')).toBe(true);
    expect(atLentCap({ lentOutMicros: '0', lentCapBps: 8500 }, '0')).toBe(false);
  });
});

describe('what a deposit needs first', () => {
  const done = { eligible: 'done', terms: 'done', wallet: 'done', verification: 'not_needed', first_deposit: 'next', first_use: 'later' } as const;
  const ready = { steps: done, verificationAboveMicros: '100000000000' };

  it('nothing, once eligibility, terms and wallet are done', () => {
    expect(notReadyFor(ready, null)).toBeNull();
    expect(notReadyFor(ready, '100000000000')).toBeNull();
  });

  it.each([
    ['eligible', 'eligibility'],
    ['terms', 'terms'],
    ['wallet', 'wallet'],
  ] as const)('a step "%s" that is anything but done blocks', (step, missing) => {
    for (const state of ['next', 'later', 'not_needed'] as const) {
      expect(notReadyFor({ ...ready, steps: { ...done, [step]: state } }, '1')).toBe(missing);
    }
  });

  it('names the first missing step, in order', () => {
    expect(notReadyFor({ ...ready, steps: { ...done, eligible: 'next', wallet: 'next' } }, null)).toBe('eligibility');
    expect(notReadyFor({ ...ready, steps: { ...done, terms: 'next', wallet: 'next' } }, null)).toBe('terms');
  });

  it('asks for verification only above the threshold, and then only "done" passes', () => {
    expect(notReadyFor(ready, '100000000001')).toBe('verification');
    expect(notReadyFor({ ...ready, steps: { ...done, verification: 'next' } }, '100000000001')).toBe('verification');
    expect(notReadyFor({ ...ready, steps: { ...done, verification: 'done' } }, '9'.repeat(30))).toBeNull();
    expect(notReadyFor({ ...ready, steps: { ...done, verification: 'next' } }, '100000000000')).toBeNull();
  });
});
