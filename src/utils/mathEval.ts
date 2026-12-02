export type CompiledMathFn = (x: number, y: number, t: number) => number;

const ALLOWED_IDENTIFIERS = new Set([
  'x',
  'y',
  't',
  'sin',
  'cos',
  'tan',
  'abs',
  'sqrt',
  'exp',
  'log',
  'pow',
  'min',
  'max',
  'pi',
  'e',
  'Math',
  'PI',
  'E',
]);

export function compileMathFormula(raw: string): {
  fn: CompiledMathFn | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { fn: null, error: 'Formula bo‘sh' };

  // Reject unsafe characters
  if (/[^0-9a-zA-Z_+\-*/^().,\s]/.test(trimmed)) {
    return { fn: null, error: 'Ruxsat etilmagan belgi mavjud' };
  }

  // Validate identifiers
  const ids = trimmed.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) ?? [];
  for (const id of ids) {
    if (!ALLOWED_IDENTIFIERS.has(id)) {
      return { fn: null, error: `Noma'lum funksiya: ${id}` };
    }
  }

  const normalized = trimmed
    .replace(/\^/g, '**')
    .replace(/\bpi\b/gi, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\b(sin|cos|tan|abs|sqrt|exp|log|pow|min|max)\b/g, 'Math.$1');

  try {
    const fn = new Function('x', 'y', 't', `return (${normalized});`) as CompiledMathFn;
    const testVal = fn(1, 1, 0);
    if (typeof testVal !== 'number' || Number.isNaN(testVal)) {
      return { fn: null, error: 'Formula son qaytarmadi' };
    }
    return { fn, error: null };
  } catch {
    return { fn: null, error: 'Formula sintaksisi noto‘g‘ri' };
  }
}
