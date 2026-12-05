export type CompiledMathFn = (x: number, y: number, t: number) => number;

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  abs: Math.abs,
  sqrt: Math.sqrt,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
};

function tokenize(input: string): Token[] {
  const raw: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount += 1;
        if (dotCount > 1) throw new Error('Noto‘g‘ri o‘nlik son');
        numStr += input[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error('Noto‘g‘ri son');
      raw.push({ type: 'num', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        id += input[i++];
      }
      raw.push({ type: 'id', value: id });
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      raw.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      raw.push({ type: 'paren', value: ch });
      i += 1;
      continue;
    }
    if (ch === ',') {
      raw.push({ type: 'comma' });
      i += 1;
      continue;
    }
    throw new Error(`Ruxsat etilmagan belgi: ${ch}`);
  }

  // Insert implicit multiplication: 2x, 2(x), )x, )(, x(y) [when x is var/const, not fn]
  const out: Token[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const cur = raw[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal =
        prev.type === 'num' ||
        (prev.type === 'paren' && prev.value === ')') ||
        (prev.type === 'id' && !(prev.value in FUNCTIONS));
      const curStartsVal =
        cur.type === 'num' ||
        cur.type === 'id' ||
        (cur.type === 'paren' && cur.value === '(');
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

/**
 * CSP-safe recursive-descent math formula compiler supporting implicit multiplication.
 */
export function compileMathFormula(raw: string): {
  fn: CompiledMathFn | null;
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { fn: null, error: 'Formula bo‘sh' };

  try {
    const tokens = tokenize(trimmed);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): CompiledMathFn => {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseTerm();
        const prevLeft = left;
        left = op === '+' ? (x, y, t) => prevLeft(x, y, t) + right(x, y, t) : (x, y, t) => prevLeft(x, y, t) - right(x, y, t);
      }
      return left;
    };

    const parseTerm = (): CompiledMathFn => {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[*/]$/)) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parsePower();
        const prevLeft = left;
        left = op === '*' ? (x, y, t) => prevLeft(x, y, t) * right(x, y, t) : (x, y, t) => prevLeft(x, y, t) / right(x, y, t);
      }
      return left;
    };

    const parsePower = (): CompiledMathFn => {
      const base = parseUnary();
      if (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value === '^') {
        consume();
        const exp = parsePower(); // right-associative
        return (x, y, t) => Math.pow(base(x, y, t), exp(x, y, t));
      }
      return base;
    };

    const parseUnary = (): CompiledMathFn => {
      if (peek()?.type === 'op') {
        const op = (peek() as { type: 'op'; value: string }).value;
        if (op === '+' || op === '-') {
          consume();
          const inner = parseUnary();
          return op === '-' ? (x, y, t) => -inner(x, y, t) : inner;
        }
      }
      return parsePrimary();
    };

    const parsePrimary = (): CompiledMathFn => {
      const tok = peek();
      if (!tok) throw new Error('Kutilmagan yakun');

      if (tok.type === 'num') {
        consume();
        const v = tok.value;
        return () => v;
      }

      if (tok.type === 'paren' && tok.value === '(') {
        consume();
        const inner = parseExpr();
        const close = consume();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error('Yopilmagan qavs');
        }
        return inner;
      }

      if (tok.type === 'id') {
        consume();
        const name = tok.value;
        if (name === 'x') return (x) => x;
        if (name === 'y') return (_x, y) => y;
        if (name === 't') return (_x, _y, t) => t;
        if (name in CONSTANTS) {
          const c = CONSTANTS[name];
          return () => c;
        }
        if (name in FUNCTIONS) {
          const fn = FUNCTIONS[name];
          const open = consume();
          if (!open || open.type !== 'paren' || open.value !== '(') {
            throw new Error(`${name}(...) qavsi kutilgan`);
          }
          const args: CompiledMathFn[] = [];
          if (!(peek()?.type === 'paren' && (peek() as { type: 'paren'; value: string }).value === ')')) {
            args.push(parseExpr());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseExpr());
            }
          }
          const close = consume();
          if (!close || close.type !== 'paren' || close.value !== ')') {
            throw new Error('Funksiya qavsi yopilmagan');
          }
          return (x, y, t) => fn(...args.map((a) => a(x, y, t)));
        }
        throw new Error(`Noma'lum funksiya: ${name}`);
      }

      throw new Error('Formula sintaksisi noto‘g‘ri');
    };

    const compiled = parseExpr();
    if (pos < tokens.length) {
      return { fn: null, error: 'Formula oxirida ortiqcha belgi bor' };
    }
    const testVal = compiled(1, 1, 0);
    if (typeof testVal !== 'number' || Number.isNaN(testVal)) {
      return { fn: null, error: 'Formula son qaytarmadi' };
    }
    return { fn: compiled, error: null };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : 'Formula sintaksisi noto‘g‘ri',
    };
  }
}
