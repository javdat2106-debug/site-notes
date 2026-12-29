const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;

function digitOf(char: string): number {
  const code = char.charCodeAt(0);
  return code >= 97 ? code - 97 : code - 22;
}

/** Декодирует одну часть домена по RFC 3492, без префикса xn--. */
function decodeLabel(input: string): string {
  const split = input.lastIndexOf('-');
  const output = split > 0 ? Array.from(input.slice(0, split)) : [];
  let code = 128;
  let bias = 72;
  let index = 0;
  let position = split > 0 ? split + 1 : 0;

  while (position < input.length) {
    const previous = index;
    let weight = 1;
    for (let k = BASE; ; k += BASE) {
      const digit = digitOf(input.charAt(position++));
      if (!(digit >= 0 && digit < BASE)) throw new RangeError('Некорректный домен');
      index += digit * weight;
      const threshold = Math.min(Math.max(k - bias, T_MIN), T_MAX);
      if (digit < threshold) break;
      weight *= BASE - threshold;
    }

    const length = output.length + 1;
    let delta = Math.floor((index - previous) / (previous === 0 ? 700 : 2));
    delta += Math.floor(delta / length);
    let k = 0;
    for (; delta > ((BASE - T_MIN) * T_MAX) / 2; k += BASE) {
      delta = Math.floor(delta / (BASE - T_MIN));
    }
    bias = k + Math.floor(((BASE - T_MIN + 1) * delta) / (delta + 38));

    code += Math.floor(index / length);
    index %= length;
    output.splice(index, 0, String.fromCodePoint(code));
    index += 1;
  }
  return output.join('');
}

/** Показывает кириллические домены по-русски: xn--e1afmkfd.xn--p1ai → пример.рф */
export function readableHost(host: string): string {
  try {
    return host
      .split('.')
      .map((label) => (label.startsWith('xn--') ? decodeLabel(label.slice(4)) : label))
      .join('.');
  } catch {
    return host;
  }
}
