export function fmt(value: number): string {
  return value.toLocaleString('vi-VN');
}

/** 10^exponent split for superscript rendering (exponent is the log10 itself). */
export function magnitudeParts(log10: number): { mantissa: string; exponent: string } {
  if (log10 < 6) return { mantissa: fmt(Math.round(10 ** log10)), exponent: '' };
  const rounded = log10 >= 1000 ? Math.round(log10) : Math.round(log10 * 10) / 10;
  return { mantissa: '10', exponent: fmt(rounded) };
}

const ROMAN: readonly [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export function roman(value: number): string {
  let n = Math.max(1, Math.min(3999, Math.round(value)));
  let out = '';
  for (const [amount, glyph] of ROMAN) {
    while (n >= amount) {
      out += glyph;
      n -= amount;
    }
  }
  return out;
}

export function charCount(n: number): string {
  return `${fmt(n)} ký tự`;
}

export function relativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

/** Short label for a location: head + tail of the hex address. */
export function shortHex(hex: string, head = 10, tail = 8): string {
  return hex.length <= head + tail + 1 ? hex : `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}
