import type { CellValue, DatabaseProperty, DatabaseRowRecord } from '../types/workspace';

/**
 * Safe sandboxed formula parser & evaluator (zero eval / new Function)
 * plus cross-database rollup aggregation utilities.
 */

type FormulaValue = number | string | boolean | null;

type TokenType =
  | 'number'
  | 'string'
  | 'boolean'
  | 'ident'
  | 'op'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'eof';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }

    // Two-character comparison operators
    const two = input.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '%', '<', '>', '!'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // String literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = '';
      i++;
      while (i < input.length && input[i] !== quote) {
        if (input[i] === '\\' && i + 1 < input.length) {
          i++;
          str += input[i++];
        } else {
          str += input[i++];
        }
      }
      if (i >= input.length) {
        throw new Error('Unterminated string literal');
      }
      i++; // closing quote
      tokens.push({ type: 'string', value: str });
      continue;
    }

    // Numbers
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(input[i + 1] ?? ''))) {
      let num = '';
      while (i < input.length && /[\d.]/.test(input[i])) {
        num += input[i++];
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }

    // Identifiers & booleans
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        ident += input[i++];
      }
      if (ident === 'true' || ident === 'false') {
        tokens.push({ type: 'boolean', value: ident });
      } else {
        tokens.push({ type: 'ident', value: ident });
      }
      continue;
    }

    throw new Error(`Unexpected character "${ch}" in formula`);
  }

  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

function toNum(v: FormulaValue): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toStr(v: FormulaValue): string {
  if (v === null || v === undefined) return '';
  return String(v);
}

function toBool(v: FormulaValue): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0 && v.toLowerCase() !== 'false';
  return false;
}

function cellToFormulaValue(val: CellValue | undefined): FormulaValue {
  if (val === undefined || val === null) return null;
  if (Array.isArray(val)) return val.join(', ');
  return val;
}

export interface FormulaResult {
  value: FormulaValue;
  error?: string;
}

/**
 * Evaluates a formula against a database row safely without dynamic code execution.
 */
export function evaluateFormula(
  expression: string,
  row: DatabaseRowRecord,
  properties: DatabaseProperty[],
): FormulaResult {
  const trimmed = expression.trim();
  if (!trimmed) return { value: null };

  const propByName = new Map<string, DatabaseProperty>();
  for (const p of properties) {
    propByName.set(p.name.trim().toLowerCase(), p);
  }

  try {
    const tokens = tokenize(trimmed);
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const callFunction = (name: string, args: FormulaValue[]): FormulaValue => {
      switch (name.toLowerCase()) {
        case 'prop': {
          const targetName = toStr(args[0]).trim().toLowerCase();
          const prop = propByName.get(targetName);
          if (!prop) return null;
          if (prop.type === 'title') return row.title;
          return cellToFormulaValue(row.values[prop.id]);
        }
        case 'if':
          return toBool(args[0] ?? null) ? (args[1] ?? null) : (args[2] ?? null);
        case 'sum':
          return args.reduce<number>((acc, v) => acc + toNum(v), 0);
        case 'avg':
          return args.length ? args.reduce<number>((acc, v) => acc + toNum(v), 0) / args.length : 0;
        case 'min':
          return args.length ? Math.min(...args.map(toNum)) : 0;
        case 'max':
          return args.length ? Math.max(...args.map(toNum)) : 0;
        case 'abs':
          return Math.abs(toNum(args[0] ?? 0));
        case 'round': {
          const n = toNum(args[0] ?? 0);
          const places = Math.max(0, Math.min(8, Math.floor(toNum(args[1] ?? 0))));
          const factor = 10 ** places;
          return Math.round(n * factor) / factor;
        }
        case 'concat':
          return args.map(toStr).join('');
        case 'len':
          return toStr(args[0] ?? '').length;
        case 'upper':
          return toStr(args[0] ?? '').toUpperCase();
        case 'lower':
          return toStr(args[0] ?? '').toLowerCase();
        case 'empty':
          return args[0] === null || args[0] === undefined || toStr(args[0]).trim() === '';
        default:
          throw new Error(`Unknown function "${name}"`);
      }
    };

    const parseExpression = (): FormulaValue => parseOr();

    const parseOr = (): FormulaValue => {
      let left = parseAnd();
      while (peek().type === 'op' && peek().value === '||') {
        consume();
        const right = parseAnd();
        left = toBool(left) || toBool(right);
      }
      return left;
    };

    const parseAnd = (): FormulaValue => {
      let left = parseComparison();
      while (peek().type === 'op' && peek().value === '&&') {
        consume();
        const right = parseComparison();
        left = toBool(left) && toBool(right);
      }
      return left;
    };

    const parseComparison = (): FormulaValue => {
      let left = parseAdditive();
      while (
        peek().type === 'op' &&
        ['==', '!=', '<', '<=', '>', '>='].includes(peek().value)
      ) {
        const op = consume().value;
        const right = parseAdditive();
        if (op === '==') left = left === right || toStr(left) === toStr(right);
        else if (op === '!=') left = !(left === right || toStr(left) === toStr(right));
        else if (op === '<') left = toNum(left) < toNum(right);
        else if (op === '<=') left = toNum(left) <= toNum(right);
        else if (op === '>') left = toNum(left) > toNum(right);
        else if (op === '>=') left = toNum(left) >= toNum(right);
      }
      return left;
    };

    const parseAdditive = (): FormulaValue => {
      let left = parseMultiplicative();
      while (peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const right = parseMultiplicative();
        if (op === '+') {
          if (typeof left === 'string' || typeof right === 'string') {
            left = toStr(left) + toStr(right);
          } else {
            left = toNum(left) + toNum(right);
          }
        } else {
          left = toNum(left) - toNum(right);
        }
      }
      return left;
    };

    const parseMultiplicative = (): FormulaValue => {
      let left = parseUnary();
      while (
        peek().type === 'op' &&
        (peek().value === '*' || peek().value === '/' || peek().value === '%')
      ) {
        const op = consume().value;
        const right = parseUnary();
        if (op === '*') left = toNum(left) * toNum(right);
        else if (op === '/') {
          const denom = toNum(right);
          left = denom === 0 ? 0 : toNum(left) / denom;
        } else {
          const denom = toNum(right);
          left = denom === 0 ? 0 : toNum(left) % denom;
        }
      }
      return left;
    };

    const parseUnary = (): FormulaValue => {
      if (peek().type === 'op' && peek().value === '-') {
        consume();
        return -toNum(parseUnary());
      }
      if (peek().type === 'op' && peek().value === '!') {
        consume();
        return !toBool(parseUnary());
      }
      return parsePrimary();
    };

    const parsePrimary = (): FormulaValue => {
      const tok = peek();
      if (tok.type === 'number') {
        consume();
        return Number(tok.value);
      }
      if (tok.type === 'string') {
        consume();
        return tok.value;
      }
      if (tok.type === 'boolean') {
        consume();
        return tok.value === 'true';
      }
      if (tok.type === 'lparen') {
        consume();
        const val = parseExpression();
        if (peek().type !== 'rparen') {
          throw new Error('Missing closing parenthesis');
        }
        consume();
        return val;
      }
      if (tok.type === 'ident') {
        const name = consume().value;
        if (peek().type === 'lparen') {
          consume();
          const args: FormulaValue[] = [];
          if (peek().type !== 'rparen') {
            args.push(parseExpression());
            while (peek().type === 'comma') {
              consume();
              args.push(parseExpression());
            }
          }
          if (peek().type !== 'rparen') {
            throw new Error(`Missing closing parenthesis in call to "${name}"`);
          }
          consume();
          return callFunction(name, args);
        }
        throw new Error(`Unexpected identifier "${name}"`);
      }
      throw new Error('Unexpected end of formula');
    };

    const result = parseExpression();
    if (peek().type !== 'eof') {
      throw new Error(`Unexpected token "${peek().value}"`);
    }
    return { value: result };
  } catch (err) {
    return {
      value: null,
      error: err instanceof Error ? err.message : 'Invalid formula',
    };
  }
}

export type RollupAggregation =
  | 'count'
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'percent_checked'
  | 'unique';

/**
 * Computes a relational rollup aggregation over linked target rows.
 */
export function computeRollup(
  linkedRowIds: string[],
  allRows: DatabaseRowRecord[],
  targetPropertyId: string,
  aggregation: RollupAggregation,
): number | string {
  const rowSet = new Set(linkedRowIds);
  const targets = allRows.filter((r) => rowSet.has(r.id));

  if (aggregation === 'count') return targets.length;
  if (targets.length === 0) return aggregation === 'percent_checked' ? '0%' : 0;

  const vals = targets.map((r) => r.values[targetPropertyId]);

  if (aggregation === 'percent_checked') {
    const checked = vals.filter((v) => v === true).length;
    return `${Math.round((checked / targets.length) * 100)}%`;
  }
  if (aggregation === 'unique') {
    const set = new Set<string>();
    for (const v of vals) {
      if (Array.isArray(v)) v.forEach((x) => set.add(x));
      else if (v !== null && v !== undefined && String(v).trim() !== '') set.add(String(v));
    }
    return set.size;
  }

  const nums = vals.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  if (aggregation === 'sum') return nums.reduce((a, b) => a + b, 0);
  if (aggregation === 'avg') {
    return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
  }
  if (aggregation === 'min') return Math.min(...nums);
  return Math.max(...nums);
}
