/** Lightweight source inspection used to locate the function a solution exposes. */
export interface SourceFunction {
  name: string;
  parameters: string[];
  returnType: string;
  /** Enclosing class name, or null for a free function. */
  owner: string | null;
}

const NOT_FUNCTIONS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'sizeof', 'function', 'synchronized', 'constructor', 'new', 'else', 'do', 'main',
]);

/** Each kind of comment and string, matched only at the current position. */
const TOKENS = {
  python: [/"""[\s\S]*?"""/y, /'''[\s\S]*?'''/y, /"(?:[^"\\\n]|\\.)*"/y, /'(?:[^'\\\n]|\\.)*'/y, /#[^\n]*/y],
  'c-like': [/\/\*[\s\S]*?\*\//y, /\/\/[^\n]*/y, /"(?:[^"\\\n]|\\.)*"/y, /'(?:[^'\\\n]|\\.)*'/y, /`(?:[^`\\]|\\[\s\S])*`/y],
};
const TOKEN_START = { python: /["'#]/g, 'c-like': /["'`/]/g };

/**
 * Blanks comments and string contents while keeping every offset and line intact.
 * This runs on untrusted code, so it has to stay linear in the length of that code.
 */
export function maskSource(code: string, language: 'python' | 'c-like'): string {
  const tokens = TOKENS[language];
  // Once an opener has no closer, later openers of that kind have none either: up to the
  // end of the line for quoted strings, and up to the end of the file for the rest.
  const unclosedUntil = tokens.map(() => -1);
  const start = new RegExp(TOKEN_START[language]);
  let result = '';
  let copied = 0;
  for (let found = start.exec(code); found; found = start.exec(code)) {
    const at = found.index;
    for (const [kind, token] of tokens.entries()) {
      if (at < unclosedUntil[kind]) continue;
      token.lastIndex = at;
      const text = token.exec(code)?.[0];
      if (text !== undefined) {
        result += code.slice(copied, at) + text.replace(/[^\n]/g, ' ');
        copied = at + text.length;
        start.lastIndex = copied;
        break;
      }
      if (!token.source.startsWith(code[at] === '/' ? '\\/' : code[at])) continue;
      if (code[at] === '`') {
        unclosedUntil[kind] = code.length;
      } else if (token.source.includes('[\\s\\S]')) {
        const opener = language === 'python' ? code[at].repeat(3) : '/*';
        if (code.startsWith(opener, at)) unclosedUntil[kind] = code.length;
      } else if (code[at] !== '/') {
        const lineEnd = code.indexOf('\n', at);
        unclosedUntil[kind] = lineEnd < 0 ? code.length : lineEnd;
      }
    }
  }
  return result + code.slice(copied);
}

export function splitParameters(parameters: string): string[] {
  const result: string[] = [];
  let current = '';
  let depth = 0;
  for (const char of parameters) {
    if ('<([{'.includes(char)) depth += 1;
    if ('>)]}'.includes(char)) depth -= 1;
    if (char === ',' && depth === 0) {
      if (current.trim()) result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result;
}

/** Finds the text between the parenthesis at `open` and its partner. */
function readParentheses(source: string, open: number): { body: string; end: number } | null {
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '(') depth += 1;
    if (source[i] === ')' && --depth === 0) return { body: source.slice(open + 1, i), end: i + 1 };
  }
  return null;
}

/** The word that ends `text`, ignoring trailing whitespace. */
function trailingWord(text: string): { word: string; start: number } {
  const end = text.trimEnd().length;
  let start = end;
  while (start > 0 && /[\w$]/.test(text[start - 1])) start -= 1;
  return { word: text.slice(start, end), start };
}

/** The class or struct whose body opens right after `statement`. */
function declaredClass(statement: string): string | null {
  const tail = statement.slice(Math.max(statement.lastIndexOf('('), statement.lastIndexOf(';')) + 1);
  return tail.match(/\b(?:class|struct)\s+(\w+)/)?.[1] ?? null;
}

function withoutIncludes(statement: string): string {
  const include = statement.lastIndexOf('#include', statement.lastIndexOf('\n'));
  return include < 0 ? statement : statement.slice(statement.indexOf('\n', include) + 1);
}

/** Enough text to hold `const name = async function name`. */
const MAX_ASSIGNMENT_LENGTH = 200;

/** Functions declared at file level or directly inside a class, in C++/Java/JavaScript. */
export function findBraceFunctions(code: string): SourceFunction[] {
  const source = maskSource(code, 'c-like');
  const functions: SourceFunction[] = [];
  const scopes: Array<string | null> = [];
  let access: 'public' | 'private' = 'public';
  let statementStart = 0;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '{') {
      const type = declaredClass(source.slice(statementStart, i));
      if (type) access = 'public';
      scopes.push(type);
      statementStart = i + 1;
      continue;
    }
    if (char === '}') {
      scopes.pop();
      statementStart = i + 1;
      continue;
    }
    if (char === ';') {
      statementStart = i + 1;
      continue;
    }
    if (char === ':') {
      const { word } = trailingWord(source.slice(Math.max(statementStart, i - MAX_ASSIGNMENT_LENGTH), i));
      if (word === 'public' || word === 'private' || word === 'protected') {
        access = word === 'public' ? 'public' : 'private';
        statementStart = i + 1;
      }
      continue;
    }
    if (char === '(') {
      const owner = scopes.length > 0 ? scopes[scopes.length - 1] : null;
      const atDeclarationLevel = scopes.length === 0 || (scopes.length === 1 && owner !== null);
      const group = readParentheses(source, i);
      if (!group) break;
      if (atDeclarationLevel) {
        const rest = source.slice(group.end);
        const opensBody = /^\s*(?:(?:const|noexcept|override)\b\s*)*(?:throws\s[\w\s,.]*)?\{/.test(rest);
        const isArrow = /^\s*=>/.test(rest);
        if (opensBody || isArrow) {
          const statement = source.slice(statementStart, i);
          const variable = statement.slice(-MAX_ASSIGNMENT_LENGTH)
            .match(/(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\s*[\w$]*\s*)?$/)?.[1];
          const last = trailingWord(statement);
          const name = last.word.replace(/^\d+/, '');
          if (variable) {
            functions.push({ name: variable, parameters: splitParameters(group.body), returnType: '', owner });
          } else if (name && opensBody && !NOT_FUNCTIONS.has(name) && name !== owner && access === 'public' && !/\bprivate\b/.test(statement)) {
            const returnType = withoutIncludes(statement.slice(0, last.start))
              .replace(/\b(public|protected|static|final|inline|virtual|function|async)\b/g, '')
              .trim();
            functions.push({ name, parameters: splitParameters(group.body), returnType, owner });
          }
        }
      }
      i = group.end - 1;
    }
  }
  return functions;
}

export function findPythonFunctions(code: string): SourceFunction[] {
  const source = maskSource(code, 'python');
  const functions: SourceFunction[] = [];
  let owner: string | null = null;
  const pattern = /^([ \t]*)(?:class\s+(\w+)|(?:async\s+)?def\s+(\w+)\s*(\())/gm;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const indent = match[1].length;
    if (match[2]) {
      if (indent === 0) owner = match[2];
      continue;
    }
    if (indent === 0) owner = null;
    const open = match.index + match[0].length - 1;
    const group = readParentheses(source, open);
    if (!group) break;
    pattern.lastIndex = group.end;
    const name = match[3];
    if (name.startsWith('_') || indent > 4) continue;
    // Read annotations from the original text so quoted types such as "TreeNode" survive masking.
    const signature = code.slice(open + 1, group.end - 1).replace(/#[^\n]*/g, '');
    const parameters = splitParameters(signature).filter((parameter) => !/^(self|cls|\*)/.test(parameter));
    const returnType = code.slice(group.end).match(/^\s*->([^\n:]+)/)?.[1].trim() ?? '';
    functions.push({ name, parameters, returnType, owner });
  }
  return functions;
}

export function findGoFunctions(code: string): SourceFunction[] {
  const source = maskSource(code, 'c-like');
  const functions: SourceFunction[] = [];
  const pattern = /^func\s+([A-Za-z_]\w*)\s*(\()/gm;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const group = readParentheses(source, match.index + match[0].length - 1);
    if (!group) break;
    pattern.lastIndex = group.end;
    if (match[1] === 'main' || match[1] === 'init') continue;
    const returnType = source.slice(group.end).match(/^\s*([^{\n]*)\{/)?.[1].trim() ?? '';
    functions.push({ name: match[1], parameters: splitParameters(group.body), returnType, owner: null });
  }
  return functions;
}

/** Prefers the problem's own function name, then the first function with a matching arity. */
export function selectEntryPoint(
  functions: SourceFunction[],
  preferredNames: string[],
  argumentCount: number,
): SourceFunction | null {
  const inSolution = functions.filter((fn) => fn.owner === 'Solution');
  const candidates = inSolution.length > 0 ? inSolution : functions.filter((fn) => fn.owner === null);
  for (const name of preferredNames) {
    const match = candidates.find((fn) => fn.name === name);
    if (match) return match;
  }
  return candidates.find((fn) => fn.parameters.length === argumentCount) ?? candidates[0] ?? null;
}
