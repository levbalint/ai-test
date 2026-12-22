/**
 * Parses a number typed by a user. Accepts "1234.5", "1 234,5", "1,234.5" and "1234,5".
 * Returns NaN for empty or invalid input, so validation can flag it.
 */
export function parseNumber(text: string): number {
  let cleaned = text.trim().replace(/[\s_']/g, '');
  if (cleaned === '') return Number.NaN;

  const hasDot = cleaned.includes('.');
  const commas = cleaned.split(',').length - 1;
  if (hasDot && commas > 0) {
    // "1,234.5": commas group thousands.
    cleaned = cleaned.replace(/,/g, '');
  } else if (!hasDot && commas === 1) {
    // "1234,5": a single comma is the decimal separator.
    cleaned = cleaned.replace(',', '.');
  } else if (commas > 1) {
    // "1,234,567": thousands only.
    cleaned = cleaned.replace(/,/g, '');
  }

  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

/** Shows a number in an input without exponent notation or float noise. */
export function formatForInput(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(Number(value.toPrecision(12)));
}
