// Money and shares for the vault dashboard.
//
// Rule: an amount is a whole number, sent by the API as a string of digits
// and kept as that string. Dollars are millionths of a dollar; shares are
// basis points (1/100 of a percent). Nothing here uses floating point: an
// amount is turned into a BigInt to format it and never into a Number.

const DIGITS = /^(0|[1-9]\d{0,38})$/;
const TYPED_DOLLARS = /^(\d{1,30})(?:\.(\d{1,6}))?$/;
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;
const MICROS_PER_DOLLAR = BigInt(1_000_000);
const MICROS_PER_CENT = BigInt(10_000);
const HUNDRED = BigInt(100);
const ZERO = BigInt(0);
const BPS = 10_000;
const COMPACT_UNITS: readonly [string, bigint][] = [
  ['B', BigInt(1_000_000_000)],
  ['M', BigInt(1_000_000)],
  ['K', BigInt(1_000)],
];

/** A string of digits with no sign, no spaces and no leading zero. */
export function isAmount(value: unknown): value is string {
  return typeof value === 'string' && DIGITS.test(value);
}

/** A whole number of basis points from 0 to 10,000. */
export function isBps(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= BPS;
}

function amount(value: string, caller: string): bigint {
  if (!isAmount(value)) throw new TypeError(`${caller}: not an amount`);
  return BigInt(value);
}

function grouped(whole: bigint): string {
  return whole.toString().replace(THOUSANDS, ',');
}

/**
 * Millionths of a dollar as "$1,234.56". Rounded DOWN to the cent: a figure
 * on screen never shows more than is there. An amount above zero and below
 * one cent is shown as "under $0.01", not as "$0.00".
 */
export function formatDollars(micros: string): string {
  const value = amount(micros, 'formatDollars');
  const cents = value / MICROS_PER_CENT;
  if (cents === ZERO && value > ZERO) return 'under $0.01';
  return `$${grouped(cents / HUNDRED)}.${(cents % HUNDRED).toString().padStart(2, '0')}`;
}

/** As formatDollars, without the cents when there are none: "$100,000", "$109.59". */
export function formatDollarsShort(micros: string): string {
  const text = formatDollars(micros);
  return text.endsWith('.00') ? text.slice(0, -3) : text;
}

/**
 * A large figure for a table: "$2.1M", "$640K", "$3M". Rounded DOWN to one
 * decimal. Under $1,000 it is the short form. For a glance only; the exact
 * figure belongs on the detail page.
 */
export function formatDollarsCompact(micros: string): string {
  const dollars = amount(micros, 'formatDollarsCompact') / MICROS_PER_DOLLAR;
  for (const [unit, size] of COMPACT_UNITS) {
    if (dollars >= size) {
      const tenths = (dollars * BigInt(10)) / size;
      const whole = tenths / BigInt(10);
      const tenth = tenths % BigInt(10);
      return `$${grouped(whole)}${tenth === ZERO ? '' : `.${tenth}`}${unit}`;
    }
  }
  return formatDollarsShort(micros);
}

/** Millionths of a dollar with every digit: "$0.175095". For figures a user may check. */
export function formatDollarsExact(micros: string): string {
  const value = amount(micros, 'formatDollarsExact');
  const fraction = (value % MICROS_PER_DOLLAR).toString().padStart(6, '0');
  return `$${grouped(value / MICROS_PER_DOLLAR)}.${fraction}`;
}

/** Basis points as a percentage: 9900 is "99%", 250 is "2.5%", 1 is "0.01%". */
export function formatBps(bps: number): string {
  if (!isBps(bps)) throw new TypeError('formatBps: not basis points');
  const whole = Math.trunc(bps / 100);
  const hundredths = bps % 100;
  if (hundredths === 0) return `${whole}%`;
  const decimals = hundredths % 10 === 0 ? String(hundredths / 10) : String(hundredths).padStart(2, '0');
  return `${whole}.${decimals}%`;
}

/**
 * What a typed dollar figure is in millionths, or null when it is not a
 * plain dollar amount ("100", "100.5", "1,000.25"). No more than six
 * decimals, so nothing is rounded on the way in.
 */
export function dollarsToMicros(text: string): string | null {
  const match = TYPED_DOLLARS.exec(text.trim().split(',').join(''));
  if (!match) return null;
  const micros = BigInt(match[1]) * MICROS_PER_DOLLAR + BigInt((match[2] ?? '').padEnd(6, '0'));
  return micros.toString();
}

/** amount * bps / 10,000, rounded down, as an amount. */
export function shareOf(micros: string, bps: number): string {
  if (!isBps(bps)) throw new TypeError('shareOf: not basis points');
  return ((amount(micros, 'shareOf') * BigInt(bps)) / BigInt(BPS)).toString();
}

/** A count for reading: "9,800". */
export function formatCount(count: string): string {
  return grouped(amount(count, 'formatCount'));
}

export function addAmounts(...values: string[]): string {
  return values.reduce((sum, value) => sum + amount(value, 'addAmounts'), ZERO).toString();
}

export function compareAmounts(a: string, b: string): -1 | 0 | 1 {
  const left = amount(a, 'compareAmounts');
  const right = amount(b, 'compareAmounts');
  return left < right ? -1 : left > right ? 1 : 0;
}
