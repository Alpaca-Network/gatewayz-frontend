import {
  addAmounts,
  compareAmounts,
  dollarsToMicros,
  formatBps,
  formatDollars,
  formatCount,
  formatDollarsCompact,
  formatDollarsExact,
  formatDollarsShort,
  isAmount,
  isBps,
  shareOf,
  formatDollarsOwed,
  formatDollarsOwedShort,
  formatDollarsSigned,
  formatShare,
} from '../amounts';

describe('isAmount', () => {
  it.each(['0', '1', '1000000', '9007199254740993', '9'.repeat(39)])('accepts %s', (v) => {
    expect(isAmount(v)).toBe(true);
  });
  it.each(['', '01', '-1', '1.5', ' 1', '1e6', '9'.repeat(40), 5, null, undefined])('refuses %p', (v) => {
    expect(isAmount(v)).toBe(false);
  });
});

describe('formatDollars', () => {
  it.each([
    ['0', '$0.00'],
    ['1', 'under $0.01'],
    ['9999', 'under $0.01'],
    ['10000', '$0.01'],
    ['19999', '$0.01'], // rounded down, never up
    ['1000000', '$1.00'],
    ['1234567890', '$1,234.56'],
    ['100000000000', '$100,000.00'],
    ['9007199254740993000000', '$9,007,199,254,740,993.00'], // above what a Number holds
  ])('%s is %s', (micros, text) => {
    expect(formatDollars(micros)).toBe(text);
  });

  it('refuses what is not an amount', () => {
    expect(() => formatDollars('1.5')).toThrow(TypeError);
    expect(() => formatDollars('-1')).toThrow(TypeError);
  });
});

describe('the short and compact forms', () => {
  it.each([
    ['100000000000', '$100,000'],
    ['109590000', '$109.59'],
    ['0', '$0'],
    ['5000', 'under $0.01'],
  ])('short: %s is %s', (micros, text) => {
    expect(formatDollarsShort(micros)).toBe(text);
  });

  it.each([
    ['2100000000000', '$2.1M'],
    ['3000000000000', '$3M'],
    ['640000000000', '$640K'],
    ['1999999999999', '$1.9M'], // rounded down, never up
    ['999990000', '$999.99'],
    ['1000000000', '$1K'],
    ['2500000000000000', '$2.5B'],
    ['0', '$0'],
  ])('compact: %s is %s', (micros, text) => {
    expect(formatDollarsCompact(micros)).toBe(text);
  });

  it('groups a count', () => {
    expect(formatCount('9800')).toBe('9,800');
    expect(formatCount('0')).toBe('0');
  });
});

describe('formatDollarsExact', () => {
  it.each([
    ['0', '$0.000000'],
    ['175095', '$0.175095'],
    ['1000000003', '$1,000.000003'],
  ])('%s is %s', (micros, text) => {
    expect(formatDollarsExact(micros)).toBe(text);
  });
});

describe('formatBps', () => {
  it.each([
    [0, '0%'],
    [1, '0.01%'],
    [5, '0.05%'],
    [10, '0.1%'],
    [250, '2.5%'],
    [1005, '10.05%'],
    [9900, '99%'],
    [9999, '99.99%'],
    [10000, '100%'],
  ])('%d is %s', (bps, text) => {
    expect(formatBps(bps)).toBe(text);
  });

  it.each([-1, 10001, 1.5, NaN])('refuses %p', (bps) => {
    expect(isBps(bps)).toBe(false);
    expect(() => formatBps(bps)).toThrow(TypeError);
  });
});

describe('dollarsToMicros', () => {
  it.each([
    ['100', '100000000'],
    ['100.5', '100500000'],
    ['1,000.25', '1000250000'],
    [' 0.000001 ', '1'],
    ['0', '0'],
  ])('%s is %s', (text, micros) => {
    expect(dollarsToMicros(text)).toBe(micros);
  });

  it.each(['', 'abc', '-5', '1.2345678', '1.', '.5', '1e3', '$5', '1 000'])('refuses %p', (text) => {
    expect(dollarsToMicros(text)).toBeNull();
  });
});

describe('shareOf', () => {
  it('rounds down', () => {
    expect(shareOf('101', 9900)).toBe('99');
    expect(shareOf('1', 9999)).toBe('0');
    expect(shareOf('9007199254740993', 10000)).toBe('9007199254740993');
  });
});

it('adds and compares amounts beyond what a Number holds', () => {
  expect(addAmounts('9007199254740993', '1')).toBe('9007199254740994');
  expect(addAmounts()).toBe('0');
  expect(compareAmounts('9007199254740993', '9007199254740992')).toBe(1);
  expect(compareAmounts('5', '5')).toBe(0);
  expect(compareAmounts('4', '5')).toBe(-1);
});

describe('what is owed, paid or must be reached', () => {
  it.each([
    ['0', '$0.00'],
    ['1', '$0.01'],
    ['10000', '$0.01'],
    ['10001', '$0.02'],
    ['10000009999', '$10,000.01'],
    ['10000000000', '$10,000.00'],
    ['9007199254740993000000', '$9,007,199,254,740,993.00'],
  ])('%s is rounded up to %s', (micros, text) => {
    expect(formatDollarsOwed(micros)).toBe(text);
  });

  it('the short form drops only whole-dollar cents', () => {
    expect(formatDollarsOwedShort('100005000')).toBe('$100.01');
    expect(formatDollarsOwedShort('100000000')).toBe('$100');
  });
});

describe('an amount about to be signed', () => {
  it('shows cents when that is exact, and every digit when it is not', () => {
    expect(formatDollarsSigned('100500000')).toBe('$100.50');
    expect(formatDollarsSigned('100999999')).toBe('$100.999999');
    expect(formatDollarsSigned('1')).toBe('$0.000001');
  });
});

describe('a share that can pass 100%', () => {
  it('formats like any share, with no upper bound', () => {
    expect(formatShare(8500)).toBe('85%');
    expect(formatShare(10001)).toBe('100.01%');
    expect(formatShare(1_000_000)).toBe('10000%');
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('refuses %p', (value) => {
    expect(() => formatShare(value)).toThrow(TypeError);
  });
});
