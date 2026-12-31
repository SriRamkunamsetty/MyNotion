/**
 * Lexicographical fractional indexing for O(1) drag-and-drop reordering.
 * Generates strictly ordered strings between any two neighbor keys using base-62 digits
 * without renumbering sibling records.
 */

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = DIGITS.length; // 62
const ZERO_CHAR = DIGITS[0]; // '0'

function charIndex(ch: string): number {
  const idx = DIGITS.indexOf(ch);
  if (idx === -1) {
    throw new Error(`Invalid fractional index character: "${ch}"`);
  }
  return idx;
}

function midpoint(a: string, b: string | null): string {
  if (b !== null && a >= b) {
    throw new Error(`Fractional index order violated: "${a}" >= "${b}"`);
  }
  if (a.endsWith(ZERO_CHAR) || (b !== null && b.endsWith(ZERO_CHAR))) {
    throw new Error('Fractional index keys must not have trailing zero digits');
  }

  if (b !== null) {
    let commonPrefix = 0;
    while (commonPrefix < Math.min(a.length, b.length) && a[commonPrefix] === b[commonPrefix]) {
      commonPrefix++;
    }
    if (commonPrefix > 0) {
      return (
        a.slice(0, commonPrefix) +
        midpoint(a.slice(commonPrefix), b.slice(commonPrefix))
      );
    }
  }

  const digitA = a ? charIndex(a[0]) : 0;
  const digitB = b !== null && b.length > 0 ? charIndex(b[0]) : BASE;

  if (digitB - digitA > 1) {
    const mid = Math.round((digitA + digitB) / 2);
    return DIGITS[mid];
  }

  if (b !== null && b.length > 1) {
    return b.slice(0, 1);
  }

  return DIGITS[digitA] + midpoint(a.slice(1), null);
}

/**
 * Generates a fractional index key strictly greater than `a` and strictly less than `b`.
 * Pass `null` for `a` to prepend before everything, or `null` for `b` to append after everything.
 */
export function generateKeyBetween(a: string | null, b: string | null): string {
  if (a === null && b === null) return 'V';
  if (a !== null && b !== null && a >= b) {
    throw new Error(`Fractional index bounds invalid: "${a}" >= "${b}"`);
  }

  // Strip prefix marker 'a' if callers supply plain base-62 strings; normalize cleanly.
  const left = a ?? '';
  const right = b;

  // Handle decrement below left-most key when a is null
  if (a === null && right !== null) {
    if (right <= '1') {
      return ZERO_CHAR + midpoint('', right.slice(1) || null);
    }
    const first = charIndex(right[0]);
    if (first > 1) {
      return DIGITS[Math.floor(first / 2)];
    }
    return right[0] + generateKeyBetween(null, right.slice(1) || null);
  }

  return midpoint(left, right);
}

/**
 * Generates `n` strictly ascending fractional keys between `a` and `b`.
 */
export function generateNKeysBetween(
  a: string | null,
  b: string | null,
  n: number,
): string[] {
  if (n <= 0) return [];
  if (n === 1) return [generateKeyBetween(a, b)];
  if (b === null) {
    const keys: string[] = [];
    let prev = a;
    for (let i = 0; i < n; i++) {
      const next = generateKeyBetween(prev, null);
      keys.push(next);
      prev = next;
    }
    return keys;
  }
  const mid = Math.floor(n / 2);
  const pivot = generateKeyBetween(a, b);
  return [
    ...generateNKeysBetween(a, pivot, mid),
    pivot,
    ...generateNKeysBetween(pivot, b, n - mid - 1),
  ];
}

/**
 * Converts a legacy numeric sortOrder index array into deterministic fractional keys.
 */
export function compareFractionalKeys(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
