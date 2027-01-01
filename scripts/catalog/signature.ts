import { findBraceFunctions, findPythonFunctions, splitParameters } from '../../lib/judge/source';

export type ValueType = 'int' | 'long' | 'float' | 'str' | 'bool' | 'char' | 'tree' | 'list' | 'void' | OwnType | { array: ValueType };
/** Types that lib/judge/adapters defines for a question. */
export type OwnType = 'node' | 'nested' | 'iterator' | 'employee';
export interface Parameter { name: string; type: ValueType }
export interface Signature { name: string; parameters: Parameter[]; returns: ValueType }
export interface DesignSignature { className: string; constructorParameters: Parameter[]; methods: Signature[] }

function parsePythonType(raw: string): ValueType | null {
  const type = raw.trim().replace(/^["']|["']$/g, '').trim();
  const optional = type.match(/^Optional\[(.*)\]$/);
  if (optional) return parsePythonType(optional[1]);
  const array = type.match(/^(?:List|list)\[(.*)\]$/);
  if (array) {
    const item = parsePythonType(array[1]);
    return item ? { array: item } : null;
  }
  const simple: Record<string, ValueType> = {
    int: 'int', float: 'float', str: 'str', bool: 'bool', TreeNode: 'tree', ListNode: 'list', None: 'void', 'TreeNode | None': 'tree', 'ListNode | None': 'list',
  };
  return simple[type] ?? null;
}

function parseParameters(parameters: string[]): Parameter[] | null {
  const parsed: Parameter[] = [];
  for (const parameter of parameters) {
    const match = parameter.match(/^(\w+)\s*:\s*([^=]+)/);
    const type = match && parsePythonType(match[2]);
    if (!match || !type) return null;
    parsed.push({ name: match[1], type });
  }
  return parsed;
}

/** Python has no char or long, so take those from the Java reference when there is one. */
function refineWithJava(signature: Signature, java: string | undefined): Signature {
  const method = java && findBraceFunctions(java).find((fn) => fn.name === signature.name && fn.parameters.length === signature.parameters.length);
  if (!method) return signature;
  const refine = (type: ValueType, declared: string): ValueType => {
    if (/^long\b/.test(declared)) return JSON.stringify(type) === '"int"' ? 'long' : type;
    if (/^char\[\]\[\]/.test(declared)) return { array: { array: 'char' } };
    if (/^char\[\]/.test(declared)) return { array: 'char' };
    if (/^char\b/.test(declared)) return 'char';
    return type;
  };
  return {
    ...signature,
    parameters: signature.parameters.map((parameter, index) => ({ ...parameter, type: refine(parameter.type, method.parameters[index]) })),
    returns: refine(signature.returns, method.returnType),
  };
}

export function readSignature(python: string | undefined, java: string | undefined): Signature | null {
  if (!python) return null;
  const fn = findPythonFunctions(python).find((candidate) => candidate.owner === 'Solution' && candidate.returnType);
  const parameters = fn && parseParameters(fn.parameters);
  const returns = fn && parsePythonType(fn.returnType);
  return fn && parameters && returns ? refineWithJava({ name: fn.name, parameters, returns }, java) : null;
}

export function readDesignSignature(python: string | undefined, operations: string[]): DesignSignature | null {
  const className = operations[0];
  const body = python?.match(new RegExp(`^class ${className}\\b[^\\n]*\\n([\\s\\S]*?)(?=^\\S|$(?![\\s\\S]))`, 'm'))?.[1];
  if (!body) return null;
  const init = body.match(/def __init__\(([^)]*)\)/)?.[1] ?? 'self';
  const constructorParameters = parseParameters(splitParameters(init).slice(1));
  const functions = findPythonFunctions(python!).filter((fn) => fn.owner === className);
  const methods: Signature[] = [];
  for (const name of new Set(operations.slice(1))) {
    const fn = functions.find((candidate) => candidate.name === name);
    const parameters = fn && parseParameters(fn.parameters);
    const returns = fn && parsePythonType(fn.returnType || 'None');
    if (!fn || !parameters || !returns) return null;
    methods.push({ name, parameters, returns });
  }
  return constructorParameters ? { className, constructorParameters, methods } : null;
}

const TYPES = new Set(['int', 'long', 'float', 'str', 'bool', 'char', 'tree', 'list', 'void', 'node', 'nested', 'iterator', 'employee']);

function parseType(raw: string): ValueType {
  if (raw.endsWith('[]')) return { array: parseType(raw.slice(0, -2)) };
  if (!TYPES.has(raw)) throw new Error(`Unknown type ${raw}`);
  return raw as ValueType;
}

/** Reads `name(param:type,...) -> type`, the format used in manualSignatures.ts and the rewrite files. */
export function parseSignature(text: string): Signature {
  const match = text.trim().match(/^(\w+)\((.*)\) -> (\S+)$/);
  if (!match) throw new Error(`Cannot read signature "${text}"`);
  return {
    name: match[1],
    parameters: match[2].split(',').filter(Boolean).map((parameter) => {
      const [name, type] = parameter.trim().split(':');
      return { name, type: parseType(type) };
    }),
    returns: parseType(match[3]),
  };
}

/** Reads a constructor line `ClassName(param:type)` followed by one method per line. */
export function parseDesign(text: string): DesignSignature {
  const [first, ...methods] = text.trim().split('\n');
  const made = parseSignature(`${first.trim()} -> void`);
  return { className: made.name, constructorParameters: made.parameters, methods: methods.map(parseSignature) };
}
