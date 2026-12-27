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

/** Blanks comments and string contents while keeping every offset and line intact. */
export function maskSource(code: string, language: 'python' | 'c-like'): string {
  const pattern = language === 'python'
    ? /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|#[^\n]*/g
    : /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;
  return code.replace(pattern, (match) => match.replace(/[^\n]/g, ' '));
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

/** Functions declared at file level or directly inside a class, in C++/Java/JavaScript. */
export function findBraceFunctions(code: string): SourceFunction[] {
  const source = maskSource(code, 'c-like');
  const functions: SourceFunction[] = [];
  const scopes: Array<string | null> = [];
  let access: 'public' | 'private' = 'public';
  let statement = '';

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '{') {
      const type = statement.match(/\b(?:class|struct)\s+(\w+)[^;(]*$/);
      if (type) access = 'public';
      scopes.push(type ? type[1] : null);
      statement = '';
      continue;
    }
    if (char === '}') {
      scopes.pop();
      statement = '';
      continue;
    }
    if (char === ';') {
      statement = '';
      continue;
    }
    if (char === ':' && /\b(public|private|protected)\s*$/.test(statement)) {
      access = /public\s*$/.test(statement) ? 'public' : 'private';
      statement = '';
      continue;
    }
    if (char === '(') {
      const owner = scopes.length > 0 ? scopes[scopes.length - 1] : null;
      const atDeclarationLevel = scopes.length === 0 || (scopes.length === 1 && owner !== null);
      const group = readParentheses(source, i);
      if (!group) break;
      const name = statement.match(/([A-Za-z_$][\w$]*)\s*$/)?.[1];
      const rest = source.slice(group.end);
      const opensBody = /^\s*(?:const\b|noexcept\b|override\b|throws\s+[\w\s,.]+)*\s*\{/.test(rest);
      if (atDeclarationLevel) {
        const parameters = splitParameters(group.body);
        const variable = statement.match(/(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\s*[\w$]*\s*)?$/)?.[1];
        const isArrow = /^\s*=>/.test(rest);
        if (variable && (opensBody || isArrow)) {
          functions.push({ name: variable, parameters, returnType: '', owner });
        } else if (name && opensBody && !NOT_FUNCTIONS.has(name) && name !== owner && access === 'public' && !/\bprivate\b/.test(statement)) {
          const returnType = statement
            .slice(0, statement.length - (statement.match(/[\w$]+\s*$/)?.[0].length ?? 0))
            .replace(/^[\s\S]*#include[^\n]*\n/, '')
            .replace(/\b(public|protected|static|final|inline|virtual|function|async)\b/g, '')
            .trim();
          functions.push({ name, parameters, returnType, owner });
        }
      }
      statement += source.slice(i, group.end);
      i = group.end - 1;
      continue;
    }
    statement += char;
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
    const name = match[3];
    if (name.startsWith('_') || indent > 4) continue;
    // Read annotations from the original text so quoted types such as "TreeNode" survive masking.
    const signature = code.slice(open + 1, group.end - 1).replace(/#[^\n]*/g, '');
    const parameters = splitParameters(signature).filter((parameter) => !/^(self|cls|\*)/.test(parameter));
    const returnType = code.slice(group.end).match(/^\s*->\s*([^\n]+?)\s*:/)?.[1] ?? '';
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
