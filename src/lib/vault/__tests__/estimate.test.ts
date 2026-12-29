import { amountProblem, estimateDeposit, roomLeft } from '../estimate';

const VAULT = {
  lastCycleRate: { yieldMicros: '109590000', perMicros: '100000000000' },
  fees: { aiBps: 300, creatorBps: 0, keeperFeeMicros: '0', redemptionBps: 0 },
};
const MODEL = { approxRequestsPerDollar: '92' };

describe('estimateDeposit', () => {
  it('scales the last cycle to the amount, takes the fee only on the AI part', () => {
    expect(estimateDeposit('100000000000', VAULT, 10000, MODEL)).toEqual({
      yieldMicros: '109590000',
      asAiMicros: '106302300',
      aiFeeMicros: '3287700',
      asCashMicros: '0',
      approxRequests: '9779',
    });
  });

  it('splits by the AI share, and the parts and the fee add back to the yield', () => {
    const e = estimateDeposit('250000000000', VAULT, 2500, MODEL)!;
    expect(e.yieldMicros).toBe('273975000');
    expect(BigInt(e.asAiMicros) + BigInt(e.aiFeeMicros) + BigInt(e.asCashMicros)).toBe(BigInt(e.yieldMicros));
    expect(e.asCashMicros).toBe('205481250');
  });

  it('with no AI share there is no AI, no fee and no requests', () => {
    expect(estimateDeposit('100000000000', VAULT, 0, MODEL)).toMatchObject({ asAiMicros: '0', aiFeeMicros: '0', asCashMicros: '109590000', approxRequests: '0' });
  });

  it('rounds down, never up', () => {
    // 1 micro earns 0.00109 micros: nothing.
    expect(estimateDeposit('1', VAULT, 10000, MODEL)).toMatchObject({ yieldMicros: '0', asAiMicros: '0' });
    expect(estimateDeposit('999', VAULT, 10000, MODEL)!.yieldMicros).toBe('1');
  });

  it('stays exact beyond what a Number holds', () => {
    expect(estimateDeposit('9007199254740993000000', VAULT, 0, null)!.yieldMicros).toBe('9870989663270654228');
  });

  it('gives no request count without an estimate for the model', () => {
    expect(estimateDeposit('100000000000', VAULT, 10000, null)!.approxRequests).toBeNull();
    expect(estimateDeposit('100000000000', VAULT, 10000, { approxRequestsPerDollar: null })!.approxRequests).toBeNull();
  });

  it('gives nothing at all before the first cycle', () => {
    expect(estimateDeposit('100000000000', { ...VAULT, lastCycleRate: null }, 10000, MODEL)).toBeNull();
  });

  it.each([-1, 10001, 2.5])('refuses %p as a share', (share) => {
    expect(() => estimateDeposit('1', VAULT, share, MODEL)).toThrow(TypeError);
  });
});

describe('roomLeft and amountProblem', () => {
  const open = { status: 'open' as const, minDepositMicros: '100000000', capMicros: '3000000000000', totalDepositsMicros: '2100000000000' };

  it('room is the cap less the deposits, never below zero, and null without a cap', () => {
    expect(roomLeft(open)).toBe('900000000000');
    expect(roomLeft({ capMicros: '5', totalDepositsMicros: '9' })).toBe('0');
    expect(roomLeft({ capMicros: null, totalDepositsMicros: '9' })).toBeNull();
  });

  it.each([
    ['100000000', null],
    ['900000000000', null],
    ['99999999', 'below_minimum'],
    ['900000000001', 'above_room'],
    ['0', 'empty'],
    [null, 'empty'],
  ])('amount %p: %p', (amount, problem) => {
    expect(amountProblem(amount, open)).toBe(problem);
  });

  it.each(['paused', 'closed', 'planned'] as const)('a %s vault takes no deposit, whatever the amount', (status) => {
    expect(amountProblem('100000000', { ...open, status })).toBe('not_open');
  });

  it('a full vault says it is full, whatever is typed, even nothing', () => {
    const full = { ...open, totalDepositsMicros: open.capMicros };
    expect(amountProblem(null, full)).toBe('at_cap');
    expect(amountProblem('100000000', full)).toBe('at_cap');
    expect(amountProblem('100000000', { ...open, totalDepositsMicros: '9000000000000' })).toBe('at_cap');
  });

  it('a vault without a cap has no upper bound', () => {
    expect(amountProblem('9'.repeat(30), { ...open, capMicros: null })).toBeNull();
  });
});
