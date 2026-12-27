/**
 * Turns the human-readable test input stored with a problem into an ordered
 * list of JSON values, so every language harness can share one simple protocol.
 *
 * Supported shapes:
 *   nums = [2,7,11,15], target = 9        named arguments (one or many lines)
 *   ["LRUCache","put"]\n[[2],[1,1]]        design problems (operations + arguments)
 *   2 7 11 15\n9                           bare values, one argument per line
 *   3 3\n1 2 3\n4 5 6\n7 8 9               matrix preceded by its dimensions
 */
export interface JudgeInput {
  names: string[];
  args: unknown[];
}

const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;

export function parseJudgeInput(raw: string): JudgeInput {
  const text = raw.replace(/\r\n/g, '\n').trim();
  if (!text) return { names: [], args: [] };

  const segments = splitTopLevel(text);
  if (segments.length > 0 && segments.every((segment) => /^[A-Za-z_]\w*\s*=(?!=)/.test(segment))) {
    const names: string[] = [];
    const args: unknown[] = [];
    for (const segment of segments) {
      const equals = segment.indexOf('=');
      names.push(segment.slice(0, equals).trim());
      args.push(parseValue(segment.slice(equals + 1)));
    }
    return { names, args };
  }

  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const matrix = parseDimensionedMatrix(lines);
  if (matrix) return { names: [], args: [matrix] };
  return { names: [], args: lines.map(parseValue) };
}

/** Splits on commas and newlines that are outside brackets and string literals. */
function splitTopLevel(text: string): string[] {
  const segments: string[] = [];
  let current = '';
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      current += char;
      if (char === '\\' && i + 1 < text.length) current += text[++i];
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    if (char === '[' || char === '{') depth += 1;
    if (char === ']' || char === '}') depth -= 1;
    if ((char === ',' || char === '\n') && depth === 0) {
      if (current.trim()) segments.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) segments.push(current.trim());
  return segments;
}

function parseValue(raw: string): unknown {
  const value = raw.trim();
  try {
    return JSON.parse(value);
  } catch {
    // Fall through to the more forgiving formats below.
  }
  if (/^[[{]/.test(value)) {
    try {
      return JSON.parse(
        value
          .replace(/'((?:[^'\\]|\\[\s\S]?)*)(?:'|$)/g, (match, inner: string) => (match.length > 1 && match.endsWith("'") ? JSON.stringify(inner) : match))
          .replace(/\bNone\b/g, 'null')
          .replace(/\bTrue\b/g, 'true')
          .replace(/\bFalse\b/g, 'false')
          .replace(/,\s*([\]}])/g, '$1'),
      );
    } catch {
      return value;
    }
  }
  if (value === 'True') return true;
  if (value === 'False') return false;
  if (value === 'None') return null;
  const tokens = value.split(/\s+/);
  if (tokens.length > 1 && tokens.every((token) => NUMBER.test(token))) return tokens.map(Number);
  if (NUMBER.test(value)) return Number(value);
  const quoted = value.match(/^'(.*)'$/) || value.match(/^"(.*)"$/);
  return quoted ? quoted[1] : value;
}

function parseDimensionedMatrix(lines: string[]): unknown[][] | null {
  const header = lines[0]?.match(/^(\d+)\s+(\d+)$/);
  if (!header) return null;
  const rows = Number(header[1]);
  const columns = Number(header[2]);
  if (rows < 1 || columns < 1 || lines.length !== rows + 1) return null;
  const matrix = lines.slice(1).map((line) => {
    const tokens = line.split(/\s+/);
    if (tokens.length === columns) return tokens.map((token) => (NUMBER.test(token) ? Number(token) : token));
    return line.length === columns ? line.split('') : [];
  });
  return matrix.every((row) => row.length === columns) ? matrix : null;
}
