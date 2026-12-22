import { describe, expect, it } from 'vitest';
import { formatForInput, parseNumber } from './parseNumber';

describe('parseNumber', () => {
  it.each([
    ['1234.5', 1234.5],
    ['1234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['1 234,5', 1234.5],
    ['1,234,567', 1234567],
    ['.5', 0.5],
    ['-3', -3],
    ['  42 ', 42],
  ])('reads %j as %d', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '1.2.3', '12a', '1e5'])('rejects %j', (text) => {
    expect(parseNumber(text)).toBeNaN();
  });
});

describe('formatForInput', () => {
  it('shows plain numbers without float noise', () => {
    expect(formatForInput(0.1 + 0.2)).toBe('0.3');
    expect(formatForInput(200000)).toBe('200000');
    expect(formatForInput(Number.NaN)).toBe('');
  });
});
