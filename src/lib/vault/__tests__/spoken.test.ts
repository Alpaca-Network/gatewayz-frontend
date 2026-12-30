// Figures as a screen reader should say them: the countdown in whole words,
// a large amount with its unit as a word.
import * as copy from '@/components/vault/copy';
import { formatDollarsCompact, formatDollarsCompactWords } from '../amounts';
import { timeLeft, timeLeftParts } from '../summary';

const NOW = Date.parse('2026-12-01T00:00:00Z');
const after = (days: number, hours: number, minutes: number) => new Date(NOW + ((days * 24 + hours) * 60 + minutes) * 60_000).toISOString();

describe('the countdown, in parts and in words', () => {
  it.each([
    [after(2, 4, 30), { days: 2, hours: 4, minutes: 30 }, '2d 4h', '2 days 4 hours'],
    [after(1, 1, 0), { days: 1, hours: 1, minutes: 0 }, '1d 1h', '1 day 1 hour'],
    [after(0, 4, 10), { days: 0, hours: 4, minutes: 10 }, '4h 10m', '4 hours 10 minutes'],
    [after(0, 1, 1), { days: 0, hours: 1, minutes: 1 }, '1h 1m', '1 hour 1 minute'],
    [after(0, 0, 10), { days: 0, hours: 0, minutes: 10 }, '10m', '10 minutes'],
    [new Date(NOW + 20_000).toISOString(), { days: 0, hours: 0, minutes: 1 }, '1m', '1 minute'],
  ])('%s', (iso, parts, short, words) => {
    expect(timeLeftParts(iso, NOW)).toEqual(parts);
    expect(timeLeft(iso, NOW)).toBe(short);
    expect(copy.timeLeftInWords(parts)).toBe(words);
  });

  it.each([null, 'not a date', new Date(NOW).toISOString(), new Date(NOW - 1).toISOString()])('is nothing for %p', (iso) => {
    expect(timeLeftParts(iso, NOW)).toBeNull();
    expect(timeLeft(iso, NOW)).toBeNull();
  });
});

describe('a large figure with its unit as a word', () => {
  it.each([
    ['2100000000000', '$2.1M', '$2.1 million'],
    ['3000000000000', '$3M', '$3 million'],
    ['640000000000', '$640K', '$640 thousand'],
    ['1999999999999999', '$1.9B', '$1.9 billion'],
    ['999990000', '$999.99', '$999.99'],
    ['0', '$0', '$0'],
  ])('%s', (micros, short, words) => {
    expect(formatDollarsCompact(micros)).toBe(short);
    expect(formatDollarsCompactWords(micros)).toBe(words);
  });

  it('refuses what is not an amount', () => {
    expect(() => formatDollarsCompactWords('-1')).toThrow(TypeError);
  });
});
