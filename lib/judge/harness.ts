import { Adapter, adapterCode, Family, findAdapter } from './adapters';
import { hasChecker } from './checkers';
import entryPoints from './entryPoints.json';
import { CPP_HARNESS, CPP_NODES, CPP_NODE_IO } from './harnesses/cpp';
import { GO_AUTO_IMPORTS, GO_HARNESS, GO_IMPORTS, GO_NODES } from './harnesses/go';
import { JAVA_HARNESS, JAVA_NODES, JAVA_PRELUDE } from './harnesses/java';
import { JAVASCRIPT_HARNESS, JAVASCRIPT_NODES } from './harnesses/javascript';
import { DIGEST_OVER, PYTHON_HARNESS, PYTHON_NODES, PYTHON_PRELUDE } from './harnesses/python';
import { parseJudgeInput } from './input';
import nodeKinds from './nodeKinds.json';
import {
  findBraceFunctions,
  findGoFunctions,
  findPythonFunctions,
  maskSource,
  selectEntryPoint,
  SourceFunction,
  splitParameters,
} from './source';

export interface PreparedProgram {
  code: string;
  stdin: string;
  /** Lines added above the user's code, used to correct reported line numbers. */
  lineOffset: number;
  /** Python only: the expression that names the user's function or class. */
  entry?: string;
}

type NodeKind = 'tree' | 'list' | 'lists' | 'void' | '';
/** Which parameters and results are trees or lists, for solutions that deleted the types of the starter code. */
const NODE_KINDS = nodeKinds as unknown as Record<string, [NodeKind[], NodeKind] | undefined>;
type NodeName = 'TreeNode' | 'ListNode';

/** These problems return a length and leave the answer in the first array. */
const PREFIX_PROBLEMS = new Set([
  'remove-duplicates-from-sorted-array',
  'remove-duplicates-from-sorted-array-ii',
  'remove-element',
]);

/**
 * Builds a runnable program from a starter-style solution. Programs that
 * already read stdin or define their own main are returned untouched.
 */
export function prepareProgram(language: string, code: string, stdin: string, problemSlug = ''): PreparedProgram {
  const untouched: PreparedProgram = { code, stdin, lineOffset: 0 };
  const family = languageFamily(language);
  if (!family || isStandalone(family, code)) {
    return family === 'java' ? { ...untouched, code: code.replace(/\bpublic(\s+class\s+Solution\b)/, '      $1') } : untouched;
  }

  const input = parseJudgeInput(stdin);
  const adapter = findAdapter(problemSlug);
  if (adapter) return prepareAdapted(adapter, family, code, input.args, problemSlug) ?? untouched;
  const design = designClass(input.args, code);
  const functions = findFunctions(family, code);
  const entry = design ? null : selectEntryPoint(functions, preferredNames(problemSlug), input.args.length);
  if (!design && !entry) return untouched;
  // Outside a problem, a plain script that merely defines helpers should run as written.
  if (entry && !entry.owner && !problemSlug && (family === 'python' || family === 'javascript')) return untouched;

  const usesNodes = /\b(TreeNode|ListNode)\b/.test(code) || /\.(left|right|next)\b/.test(code);
  const documented = [...code.matchAll(/@param\s*\{([^}@]*)\}/g)].map((match) => match[1]);
  const known = NODE_KINDS[problemSlug];
  const kinds = entry ? entry.parameters.map((parameter, index) => parameterKind(parameter, documented[index], family, usesNodes, known?.[0][index])) : constructorKinds(code, family, usesNodes);
  let args = input.args;
  let cycle = -1;
  if (input.names.join() === 'head,pos' && entry?.parameters.length === 1) {
    cycle = Number(args[1]);
    args = args.slice(0, 1);
  }
  const request = JSON.stringify([
    design ? 'design' : 'call',
    args,
    kinds,
    entry ? returnKind(entry, code, family, known?.[1]) : '',
    PREFIX_PROBLEMS.has(problemSlug) ? 1 : 0,
    cycle,
  ]);
  return { ...BUILD[family](code, entry, design, input.args), stdin: request };
}

/**
 * One program that answers every input in a single run, or null when the code reads its input itself.
 * The answers come back between lines that start with the tag, see lib/judge/run.ts.
 */
export function prepareBatch(language: string, code: string, inputs: string[], problemSlug: string, tag: string): PreparedProgram | null {
  const programs = inputs.map((input) => prepareProgram(language, code, input, problemSlug));
  if (programs.length === 0 || programs.some((program, i) => program.stdin === inputs[i] && program.code === code)) return null;
  let [shared] = programs;
  if (programs.some((program) => program.code !== shared.code)) {
    // The C++ driver names every method it calls, so build it once for all the calls in the batch.
    const calls = inputs.map((input) => parseJudgeInput(input).args as [string[], unknown[][]]);
    if (!calls.every((call) => call.length === 2 && call.every(Array.isArray))) return null;
    const names = [calls[0][0][0], ...new Set(calls.flatMap(([operations]) => operations.slice(1)))];
    const values = [calls[0][1][0], ...names.slice(1).map(() => [])];
    shared = prepareProgram(language, code, `${JSON.stringify(names)}\n${JSON.stringify(values)}`, problemSlug);
  }
  const longest = hasChecker(problemSlug) ? 1e9 : DIGEST_OVER;
  return { ...shared, stdin: `["batch",${JSON.stringify(tag)},[${programs.map((program) => program.stdin).join(',')}],${longest}]` };
}

const findFunctions = (family: Family, code: string) =>
  (family === 'python' ? findPythonFunctions(code) : family === 'go' ? findGoFunctions(code) : findBraceFunctions(code));

/** Runs a solution through its adapter, see lib/judge/adapters. */
function prepareAdapted(adapter: Adapter, family: Family, code: string, rawArgs: unknown[], slug: string): PreparedProgram | null {
  const { definition, glue } = adapterCode(adapter, family);
  const source = maskSource(code, family === 'python' ? 'python' : 'c-like');
  let call = '';
  if (glue.includes('__USER__')) {
    const entry = selectEntryPoint(findFunctions(family, code), preferredNames(slug), adapter.arity);
    if (!entry) return null;
    const make = { python: '', cpp: '', go: '', java: 'new ', javascript: 'new ' }[family];
    call = entry.owner ? `${make}${entry.owner}().${entry.name}` : entry.name;
  }
  let args: unknown[] = [];
  try {
    args = adapter.prepare ? adapter.prepare(rawArgs) : rawArgs;
  } catch {
    // Custom input in another shape: the harness reports that a value is missing.
  }
  const codec = /\b(?:class|struct)\s+Codec\b/.test(source) ? 'Codec' : 'Solution';
  const adapted = glue
    .replace(/__USER__/g, () => call)
    .replace(/__CODEC__/g, codec)
    .replace(/@(\w+)\(/g, (_match, name: string) => {
      const exported = name[0].toUpperCase() + name.slice(1);
      return `${new RegExp(`\\)\\s*${name}\\s*\\(`).test(source) ? name : exported}(`;
    });
  const declared = definition && new RegExp(`\\b(?:class|struct|function|type|func|def|var|let|const)\\s+${definition.name}\\b`).test(source);
  // buildCpp would take the std:: in the adapter for the solution's own.
  const namespace = family === 'cpp' && !OWN_NAMESPACE.test(code) ? 'using namespace std;\n' : '';
  const helper = namespace + (definition && !declared ? definition.code : '');
  const owner = family === 'go' || family === 'javascript' ? null : '__CfGlue';
  const entry: SourceFunction = { name: owner ? 'solve' : '__cfSolve', owner, parameters: [], returnType: '' };
  const mode = adapter.design ? 'design' : 'call';
  const stdin = JSON.stringify([mode, args, adapter.kinds, adapter.returns, 0, -1]);
  const full = `${code}\n${family === 'python' || family === 'cpp' ? '' : helper}${adapted}`;
  const built = adapter.design && family === 'go'
    ? buildGo(full, { ...entry, name: '__cfNew' }, null)
    : BUILD[family](full, adapter.design ? null : entry, adapter.design ? '__CfGlue' : null, rawArgs, helper);
  // The entry names the adapter's function, which only exists inside this program.
  return { ...built, entry: undefined, stdin };
}

function languageFamily(language: string): Family | null {
  if (['python', 'python3', 'py'].includes(language)) return 'python';
  if (['javascript', 'js'].includes(language)) return 'javascript';
  if (['cpp', 'c++'].includes(language)) return 'cpp';
  if (['go', 'golang'].includes(language)) return 'go';
  return language === 'java' ? 'java' : null;
}

function isStandalone(family: Family, code: string): boolean {
  const source = maskSource(code, family === 'python' ? 'python' : 'c-like');
  switch (family) {
    case 'python':
      return /\bsys\.stdin\b|\bopen\(\s*0|(?<![\w.])(?<!def )input\s*\(/.test(source);
    case 'javascript':
      return /\bprocess\.stdin\b|\breadFileSync\b|\breadline\b/.test(source);
    case 'java':
      return /\bstatic\s+(?:public\s+|final\s+)*void\s+main\s*\(/.test(source);
    case 'go':
      return /^func\s+main\s*\(/m.test(source);
    default:
      return /\bmain\s*\(/.test(source);
  }
}

function preferredNames(slug: string): string[] {
  const official = (entryPoints as Record<string, string>)[slug];
  const fromSlug = slug.replace(/-([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
  return [official, fromSlug].filter(Boolean);
}

function designClass(args: unknown[], code: string): string | null {
  const [operations, parameters] = args;
  if (args.length !== 2 || !Array.isArray(operations) || !Array.isArray(parameters)) return null;
  if (operations.length === 0 || operations.length !== parameters.length || !parameters.every(Array.isArray)) return null;
  const name = operations[0];
  if (typeof name !== 'string' || !/^[A-Z]\w*$/.test(name)) return null;
  return new RegExp(`\\b${name}\\b`).test(code) ? name : null;
}

function nodeKind(type: string): NodeKind {
  if (/TreeNode/.test(type)) return 'tree';
  if (/ListNode/.test(type)) return /List\[|list\[|ListNode\s*\[\]|Array\.?</.test(type.replace(/Optional\[ListNode\]/g, 'ListNode')) ? 'lists' : 'list';
  return '';
}

function parameterKind(parameter: string, documentedType: string | undefined, family: Family, usesNodes: boolean, known?: NodeKind): NodeKind {
  if (family !== 'python' && family !== 'javascript') return '';
  if (family === 'python' && parameter.includes(':')) return nodeKind(parameter.slice(parameter.indexOf(':')));
  if (documentedType !== undefined) return nodeKind(documentedType);
  if (known !== undefined) return known;
  if (!usesNodes) return '';
  const name = parameter.replace(/[=:][\s\S]*$/, '').trim();
  if (/^(root\d?|subRoot|tree\d?)$/.test(name)) return 'tree';
  if (name === 'lists') return 'lists';
  return /^(head\w?|l[12]|list[12])$/.test(name) ? 'list' : '';
}

/** Class problems such as a BST iterator receive a tree or a list in the constructor. Java, Go and C++ convert it by type. */
function constructorKinds(code: string, family: Family, usesNodes: boolean): NodeKind[] {
  if (family !== 'python' && family !== 'javascript') return [];
  const parameters = code.match(family === 'python' ? /def\s+__init__\(\s*self\s*,\s*((?:root|head)\b[^,)]*)\)/ : /(?:\bconstructor|\bfunction\s+[A-Z]\w*|=\s*function)\s*\(\s*(root|head)\s*\)/);
  return parameters ? [parameterKind(parameters[1], undefined, family, usesNodes)] : [];
}

function returnKind(entry: SourceFunction, code: string, family: Family, known?: NodeKind): NodeKind {
  const type = family === 'javascript' ? code.match(/@returns?\s*\{([^}@]*)\}/)?.[1] ?? '' : entry.returnType;
  if (/^(None|void)\b/.test(type) || !type) return (!type && known) || 'void';
  return nodeKind(type);
}

/** Declares TreeNode/ListNode when the solution uses them but only has the usual commented-out definition. */
function missingNodes(code: string, family: Family, kinds: string): NodeName[] {
  const source = maskSource(code, family === 'python' ? 'python' : 'c-like');
  return (['TreeNode', 'ListNode'] as const).filter((name) => {
    const declared = new RegExp(`\\b(?:class|struct|function|type|var|let|const)\\s+${name}\\b`).test(source);
    return !declared && (kinds === 'always' || new RegExp(`\\b${name}\\b`).test(source));
  });
}

type Built = Omit<PreparedProgram, 'stdin'>;

function buildPython(code: string, entry: SourceFunction | null, design: string | null, _args: unknown[] = [], helper = ''): Built {
  const target = design ?? (entry?.owner ? `${entry.owner}().${entry.name}` : entry!.name);
  const future = /^[^\S\n]*from\s+__future__\b/m.test(code);
  const nodes = missingNodes(code, 'python', 'always').map((name) => PYTHON_NODES[name]).join('') + helper;
  const prelude = future ? '' : PYTHON_PRELUDE + nodes;
  return {
    code: `${prelude}${code}\n${future ? nodes : ''}${PYTHON_HARNESS.replace(/__CF_ENTRY__/g, () => target)}`,
    lineOffset: countLines(prelude),
    entry: target,
  };
}

function buildJavaScript(code: string, entry: SourceFunction | null, design: string | null): Built {
  const nodes = missingNodes(code, 'javascript', 'always').map((name) => JAVASCRIPT_NODES[name]).join('');
  const call = entry?.owner ? `new ${entry.owner}().${entry.name}` : entry?.name ?? 'undefined';
  return {
    code: `${code}\n${nodes}${JAVASCRIPT_HARNESS.replace('__CF_CLASS__', () => design ?? 'Object').replace('__CF_CALL__', () => call)}`,
    lineOffset: 0,
  };
}

function buildJava(code: string, entry: SourceFunction | null, design: string | null): Built {
  const source = code.replace(/^([^\S\n]*)public(\s+(?:final\s+)?class\b)/gm, '$1      $2').replace(/^\s*package\s[^;]+;/, '');
  const nodes = missingNodes(code, 'java', '').map((name) => JAVA_NODES[name]).join('');
  const harness = JAVA_HARNESS
    .replace('__CF_CLASS__', () => design ?? entry?.owner ?? 'Solution')
    .replace('__CF_METHOD__', () => entry?.name ?? '');
  return { code: `${JAVA_PRELUDE}${source}\n${nodes}${harness}`, lineOffset: 0 };
}

function buildGo(code: string, entry: SourceFunction | null, design: string | null): Built {
  const imports = new Map<string, string>();
  const blank = (text: string) => text.replace(/[^\n]/g, '');
  const body = code
    .replace(/^\s*package\s+\w+[^\n]*/, blank)
    .replace(/^import\s*\(([\s\S]*?)\)/gm, (match, group: string) => {
      for (const item of group.matchAll(/(?:(?<![\w.])([\w.]+)\s+)?"([^"]+)"/g)) imports.set(item[2], item[1] ?? '');
      return blank(match);
    })
    .replace(/^import\s+(?:([\w.]+)\s+)?"([^"]+)"[^\n]*/gm, (match, alias: string | undefined, path: string) => {
      imports.set(path, alias ?? '');
      return blank(match);
    });
  const source = maskSource(body, 'c-like');
  // Import paths come from the submitted code, so they never go into a pattern unescaped.
  const uses = (name: string) => /^\w+$/.test(name) && new RegExp(`\\b${name}\\.[A-Z]`).test(source);
  // Go rejects unused imports, which would fail a correct answer over the starter's own import block.
  for (const [path, alias] of imports) {
    if (!alias || (alias !== '_' && alias !== '.')) {
      if (!uses(alias || path.split('/').pop()!)) imports.delete(path);
    }
  }
  for (const [name, path] of Object.entries(GO_AUTO_IMPORTS)) {
    const shadowed = new RegExp(`\\b${name}\\s*(?::=|,)|\\bvar\\s+${name}\\b`).test(source);
    if (uses(name) && !imports.has(path) && !shadowed) imports.set(path, '');
  }
  const importLine = [...imports].map(([path, alias]) => `${alias} "${path}"`.trim()).concat(GO_IMPORTS).join('; ');
  const nodes = missingNodes(code, 'go', '').map((name) => GO_NODES[name]).join('');
  const target = design ? 'Constructor' : entry!.name;
  return {
    code: `package main; import (${importLine});${body}\n${nodes}${GO_HARNESS.replace('__CF_ENTRY__', () => target)}`,
    lineOffset: 0,
  };
}

const OWN_NAMESPACE = /\bstd::|\busing\s+namespace\s+std\b/;

function buildCpp(code: string, entry: SourceFunction | null, design: string | null, args: unknown[], helper = ''): Built {
  const nodes = missingNodes(code, 'cpp', '');
  const usesNode = (name: NodeName) => new RegExp(`\\b${name}\\b`).test(maskSource(code, 'c-like'));
  const namespace = OWN_NAMESPACE.test(code) ? '' : 'using namespace std;\n';
  const nodeIo = (['TreeNode', 'ListNode'] as const).filter(usesNode).map((name) => CPP_NODE_IO[name]).join('');
  const main = design ? cppDesignMain(code, design, args) : cppCallMain(entry!);
  return {
    code: `#include <bits/stdc++.h>\n${namespace}${nodes.map((name) => CPP_NODES[name]).join('')}${helper}#line 1\n${code}\n${CPP_HARNESS
      .replace('__CF_NODE_IO__', () => nodeIo)
      .replace('__CF_MAIN__', () => main)}`,
    lineOffset: 0,
  };
}

function cppCallMain(entry: SourceFunction): string {
  const self = entry.owner ? `${entry.owner} __cf_self;` : '__cf_free __cf_self;';
  const target = entry.owner ? `&${entry.owner}::${entry.name}` : `&${entry.name}`;
  return `    ${self}\n    __cf_call(__cf_out, __cf_self, ${target}, __cf_args, true, __cf_with_prefix);`;
}

function cppDesignMain(code: string, name: string, args: unknown[]): string {
  const source = maskSource(code, 'c-like');
  const body = source.slice(Math.max(0, source.search(new RegExp(`\\b(?:class|struct)\\s+${name}\\b`))));
  const parameters = splitParameters(body.match(new RegExp(`(?<![~\\w])${name}\\s*\\(([^()]*)\\)`))?.[1] ?? '');
  const types = parameters.map((parameter) => parameter.replace(/=[\s\S]*$/, '').replace(/\b\w+\s*$/, '').trim() || parameter);
  const values = types.map(
    (type, index) => `    auto __cf_p${index} = __cf_io<typename std::decay<${type}>::type>::from(__cf_args[1].items[0].items.at(${index}));`,
  );
  const methods = [...new Set((args[0] as string[]).slice(1))].filter((method) => /^\w+$/.test(method));
  return [
    ...values,
    `    ${name}* __cf_self = new ${name}(${types.map((_type, index) => `__cf_p${index}`).join(', ')});`,
    '    __cf_out << "[null";',
    '    for (size_t i = 1; i < __cf_args[0].items.size(); i++) {',
    '        const std::string& op = __cf_args[0].items[i].text; const auto& values = __cf_args[1].items[i].items; __cf_out << \',\'; (void)values;',
    ...methods.map((method) => `        if (op == "${method}") { __cf_call(__cf_out, *__cf_self, &${name}::${method}, values, false, false); continue; }`),
    '    }',
    '    __cf_out << "]";',
  ].join('\n').replace(/new (\w+)\(\);/, 'new $1();');
}

const BUILD = { python: buildPython, javascript: buildJavaScript, java: buildJava, go: buildGo, cpp: buildCpp };

function countLines(text: string): number {
  return (text.match(/\n/g) ?? []).length;
}
