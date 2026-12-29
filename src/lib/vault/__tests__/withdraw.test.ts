import { freeToWithdrawMicros, withdrawProblem } from '../withdraw';

const D = { principalMicros: '100000000000', lockedMicros: '12500000000', withdrawingMicros: '0' };

describe('freeToWithdrawMicros', () => {
  it('is the deposit less what backs a loan and what is already leaving', () => {
    expect(freeToWithdrawMicros(D)).toBe('87500000000');
    expect(freeToWithdrawMicros({ ...D, withdrawingMicros: '500000000' })).toBe('87000000000');
    expect(freeToWithdrawMicros({ ...D, lockedMicros: '0' })).toBe('100000000000');
  });

  it('is never below zero', () => {
    expect(freeToWithdrawMicros({ principalMicros: '5', lockedMicros: '4', withdrawingMicros: '4' })).toBe('0');
  });
});

describe('withdrawProblem', () => {
  it.each([
    ['87500000000', null],
    ['1', null],
    ['87500000001', 'above_free'],
    ['100000000000', 'above_free'], // the whole deposit, while part of it backs a loan
    ['0', 'empty'],
    [null, 'empty'],
  ])('amount %p: %p', (amount, problem) => {
    expect(withdrawProblem(amount, D)).toBe(problem);
  });
});
