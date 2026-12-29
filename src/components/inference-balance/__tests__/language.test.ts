/**
 * Inference balance copy policy. The product name is "inference balance".
 * Its copy never describes it as a rate of return or as money, and never
 * promises an amount. The backend's disclaimer is shown as sent and is not
 * checked here.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { formatLinkedDate, formatShare, formatTokens, shareLine, shortKey } from '../copy';

const ROOT = join(__dirname, '..', '..', '..', '..');
const FILES = [
  'src/components/inference-balance/copy.ts',
  'src/components/inference-balance/InferenceBalancePanel.tsx',
  'src/lib/inference-balance/api.ts',
  'src/lib/inference-balance/owner-wallet.ts',
  'src/app/settings/inference-balance/page.tsx',
];
const FORBIDDEN = [
  /\bapy\b/i,
  /\bapr\b/i,
  /\binterest/i,
  /\byield/i,
  /guarantee/i,
  /inference credits/i,
  /discount credits/i,
  /free inference/i,
  /\brewards?\b/i,
  /withdraw/i,
];

describe('inference balance language guard', () => {
  it.each(FILES)('%s avoids every forbidden word', (file) => {
    const source = readFileSync(join(ROOT, file), 'utf8');
    expect(FORBIDDEN.filter((pattern) => pattern.test(source)).map(String)).toEqual([]);
  });
});

describe('formatting', () => {
  it.each([
    ['0', '0'],
    ['999', '999'],
    ['1000', '1,000'],
    ['1234567', '1,234,567'],
    // Above 2^53: grouped digit by digit, never through a number.
    ['9007199254740993', '9,007,199,254,740,993'],
  ])('groups %s as %s', (amount, expected) => {
    expect(formatTokens(amount)).toBe(expected);
  });

  it.each([
    [9900, '99%'],
    [9950, '99.5%'],
    [9905, '99.05%'],
    [10000, '100%'],
    [0, '0%'],
  ])('shows %i basis points as %s', (bps, expected) => {
    expect(formatShare(bps)).toBe(expected);
  });

  it('says what the balance pays and what it does not', () => {
    expect(shareLine(9900)).toBe(
      'Your inference balance pays for up to 99% of the tokens of a request. The rest is charged to your paid balance.',
    );
  });

  it('shortens a key and leaves a short one alone', () => {
    expect(shortKey('ab'.repeat(20) + 'cd'.repeat(8))).toBe('abababab…cdcdcdcd');
    expect(shortKey('abcd')).toBe('abcd');
  });

  it('shows the link date in UTC, and nothing for a missing or unreadable one', () => {
    expect(formatLinkedDate('2026-12-28T23:30:00+00:00')).toBe('Dec 28, 2026');
    expect(formatLinkedDate(null)).toBe('');
    expect(formatLinkedDate('not a date')).toBe('');
  });
});
