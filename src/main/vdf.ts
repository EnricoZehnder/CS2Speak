// Minimal parser for Valve's KeyValues text format (libraryfolders.vdf etc).

export interface VdfObject {
  [key: string]: string | VdfObject;
}

export function parseVdf(input: string): VdfObject {
  const tokens = tokenize(input);
  let pos = 0;

  function parseObject(nested: boolean): VdfObject {
    const obj: VdfObject = {};
    while (pos < tokens.length) {
      const tok = tokens[pos++]!;
      if (tok.type === 'close') {
        if (!nested) throw new Error('unexpected }');
        return obj;
      }
      if (tok.type !== 'string') throw new Error('expected key');
      const next = tokens[pos++];
      if (!next) throw new Error(`missing value for "${tok.value}"`);
      if (next.type === 'open') obj[tok.value] = parseObject(true);
      else if (next.type === 'string') obj[tok.value] = next.value;
      else throw new Error('unexpected }');
    }
    if (nested) throw new Error('unexpected end of input');
    return obj;
  }

  return parseObject(false);
}

type Token = { type: 'open' } | { type: 'close' } | { type: 'string'; value: string };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i]!;
    if (c === '{') {
      tokens.push({ type: 'open' });
      i++;
    } else if (c === '}') {
      tokens.push({ type: 'close' });
      i++;
    } else if (c === '"') {
      let value = '';
      i++;
      while (i < input.length && input[i] !== '"') {
        if (input[i] === '\\' && i + 1 < input.length) {
          const n = input[i + 1]!;
          value += n === 'n' ? '\n' : n === 't' ? '\t' : n;
          i += 2;
        } else {
          value += input[i++];
        }
      }
      i++;
      tokens.push({ type: 'string', value });
    } else if (c === '/' && input[i + 1] === '/') {
      while (i < input.length && input[i] !== '\n') i++;
    } else if (/\s/.test(c)) {
      i++;
    } else {
      // unquoted token
      let value = '';
      while (i < input.length && !/[\s{}"]/.test(input[i]!)) value += input[i++];
      tokens.push({ type: 'string', value });
    }
  }
  return tokens;
}
