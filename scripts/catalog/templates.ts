import { DesignSignature, Parameter, Signature, ValueType } from './signature';

export interface Templates { python: string; cpp: string; javascript: string; java: string; go: string }

const isArray = (type: ValueType): type is { array: ValueType } => typeof type === 'object';
const TODO = 'Write your solution here';

function pythonType(type: ValueType): string {
  if (isArray(type)) return `List[${pythonType(type.array)}]`;
  return { int: 'int', long: 'int', float: 'float', str: 'str', char: 'str', bool: 'bool', tree: 'Optional[TreeNode]', list: 'Optional[ListNode]', void: 'None' }[type];
}
function cppType(type: ValueType): string {
  if (isArray(type)) return `vector<${cppType(type.array)}>`;
  return { int: 'int', long: 'long long', float: 'double', str: 'string', char: 'char', bool: 'bool', tree: 'TreeNode*', list: 'ListNode*', void: 'void' }[type];
}
function jsType(type: ValueType): string {
  if (isArray(type)) return `${jsType(type.array)}[]`;
  return { int: 'number', long: 'number', float: 'number', str: 'string', char: 'string', bool: 'boolean', tree: 'TreeNode', list: 'ListNode', void: 'void' }[type];
}
function javaType(type: ValueType, returned = false): string {
  // Collections of rows and strings are easier to build as lists, as the reference solutions do.
  if (isArray(type) && returned && (isArray(type.array) || type.array === 'str')) return `List<${javaBoxed(type.array)}>`;
  if (isArray(type)) return `${javaType(type.array)}[]`;
  return { int: 'int', long: 'long', float: 'double', str: 'String', char: 'char', bool: 'boolean', tree: 'TreeNode', list: 'ListNode', void: 'void' }[type];
}
function javaBoxed(type: ValueType): string {
  if (isArray(type)) return `List<${javaBoxed(type.array)}>`;
  return ({ int: 'Integer', long: 'Long', float: 'Double', bool: 'Boolean', char: 'Character' } as Record<string, string>)[type] ?? javaType(type);
}
function goType(type: ValueType): string {
  if (isArray(type)) return `[]${goType(type.array)}`;
  return { int: 'int', long: 'int64', float: 'float64', str: 'string', char: 'byte', bool: 'bool', tree: '*TreeNode', list: '*ListNode', void: '' }[type];
}

function defaultValue(type: ValueType, language: 'cpp' | 'java' | 'go'): string {
  if (isArray(type)) {
    if (language === 'cpp') return '{}';
    if (language === 'go') return 'nil';
    const declared = javaType(type, true);
    return declared.startsWith('List<') ? 'new ArrayList<>()' : `new ${declared.replace('[]', '[0]')}`;
  }
  const empty = { cpp: 'nullptr', java: 'null', go: 'nil' }[language];
  return { int: '0', long: '0', float: '0.0', str: '""', char: "'a'", bool: 'false', tree: empty, list: empty, void: '' }[type];
}

const returnLine = (type: ValueType, language: 'cpp' | 'java' | 'go', indent: string) =>
  type === 'void' ? '' : `\n${indent}return ${defaultValue(type, language)}${language === 'go' ? '' : ';'}`;

function mentions(types: ValueType[], node: 'tree' | 'list'): boolean {
  return types.some((type) => (isArray(type) ? mentions([type.array], node) : type === node));
}

const NODE_COMMENTS = {
  tree: {
    python: '# Definition for a binary tree node.\n# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\n',
    cpp: '/**\n * Definition for a binary tree node.\n * struct TreeNode {\n *     int val;\n *     TreeNode *left;\n *     TreeNode *right;\n *     TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}\n * };\n */\n',
    javascript: '/**\n * Definition for a binary tree node.\n * function TreeNode(val, left, right) {\n *     this.val = val; this.left = left; this.right = right;\n * }\n */\n',
    java: '/**\n * Definition for a binary tree node.\n * class TreeNode {\n *     int val;\n *     TreeNode left;\n *     TreeNode right;\n *     TreeNode(int val) { this.val = val; }\n * }\n */\n',
    go: '/**\n * Definition for a binary tree node.\n * type TreeNode struct {\n *     Val int\n *     Left *TreeNode\n *     Right *TreeNode\n * }\n */\n',
  },
  list: {
    python: '# Definition for singly-linked list.\n# class ListNode:\n#     def __init__(self, val=0, next=None):\n#         self.val = val\n#         self.next = next\n',
    cpp: '/**\n * Definition for singly-linked list.\n * struct ListNode {\n *     int val;\n *     ListNode *next;\n *     ListNode(int x) : val(x), next(nullptr) {}\n * };\n */\n',
    javascript: '/**\n * Definition for singly-linked list.\n * function ListNode(val, next) {\n *     this.val = val; this.next = next;\n * }\n */\n',
    java: '/**\n * Definition for singly-linked list.\n * class ListNode {\n *     int val;\n *     ListNode next;\n *     ListNode(int val) { this.val = val; }\n * }\n */\n',
    go: '/**\n * Definition for singly-linked list.\n * type ListNode struct {\n *     Val int\n *     Next *ListNode\n * }\n */\n',
  },
};

/** C++ and Java parameters are passed the way the reference solutions take them. */
const cppParameter = ({ name, type }: Parameter) => `${cppType(type)}${isArray(type) ? '&' : ''} ${name}`;
const RESERVED_GO = new Set(['type', 'func', 'range', 'map', 'var', 'len']);
const goName = (name: string) => (RESERVED_GO.has(name) ? `${name}_` : name);
const goParameters = (parameters: Parameter[]) => parameters.map(({ name, type }) => `${goName(name)} ${goType(type)}`).join(', ');
const capitalize = (name: string) => name[0].toUpperCase() + name.slice(1);
const jsDoc = (parameters: Parameter[], returns: ValueType) =>
  `/**\n${parameters.map(({ name, type }) => ` * @param {${jsType(type)}} ${name}\n`).join('')} * @return {${jsType(returns)}}\n */\n`;

export function functionTemplates({ name, parameters, returns }: Signature): Templates {
  const types = [...parameters.map((parameter) => parameter.type), returns];
  const nodes = (language: keyof Templates) =>
    (['tree', 'list'] as const).filter((node) => mentions(types, node)).map((node) => NODE_COMMENTS[node][language]).join('');
  const names = parameters.map((parameter) => parameter.name).join(', ');
  return {
    python: `${nodes('python')}class Solution:\n    def ${name}(self, ${parameters.map((p) => `${p.name}: ${pythonType(p.type)}`).join(', ')}) -> ${pythonType(returns)}:\n        # ${TODO}\n        pass\n`,
    cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\n${nodes('cpp')}class Solution {\npublic:\n    ${cppType(returns)} ${name}(${parameters.map(cppParameter).join(', ')}) {\n        // ${TODO}${returnLine(returns, 'cpp', '        ')}\n    }\n};\n`,
    javascript: `${nodes('javascript')}${jsDoc(parameters, returns)}function ${name}(${names}) {\n  // ${TODO}\n}\n`,
    java: `import java.util.*;\n\n${nodes('java')}class Solution {\n    public ${javaType(returns, true)} ${name}(${parameters.map((p) => `${javaType(p.type)} ${p.name}`).join(', ')}) {\n        // ${TODO}${returnLine(returns, 'java', '        ')}\n    }\n}\n`,
    go: `package main\n\n${nodes('go')}func ${name}(${goParameters(parameters)}) ${goType(returns)}${returns === 'void' ? '' : ' '}{\n    // ${TODO}${returnLine(returns, 'go', '    ')}\n}\n`,
  };
}

export function designTemplates({ className, constructorParameters, methods }: DesignSignature): Templates {
  const python = (parameters: Parameter[]) => ['self', ...parameters.map((p) => `${p.name}: ${pythonType(p.type)}`)].join(', ');
  const java = (parameters: Parameter[]) => parameters.map((p) => `${javaType(p.type)} ${p.name}`).join(', ');
  const js = (parameters: Parameter[]) => parameters.map((p) => p.name).join(', ');
  return {
    python: `class ${className}:\n    def __init__(${python(constructorParameters)}):\n        pass\n${methods.map((m) => `\n    def ${m.name}(${python(m.parameters)}) -> ${pythonType(m.returns)}:\n        pass\n`).join('')}`,
    cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nclass ${className} {\npublic:\n    ${className}(${constructorParameters.map(cppParameter).join(', ')}) {\n    }\n${methods.map((m) => `\n    ${cppType(m.returns)} ${m.name}(${m.parameters.map(cppParameter).join(', ')}) {${returnLine(m.returns, 'cpp', '        ')}\n    }\n`).join('')}};\n`,
    javascript: `class ${className} {\n  constructor(${js(constructorParameters)}) {\n  }\n${methods.map((m) => `\n  ${m.name}(${js(m.parameters)}) {\n  }\n`).join('')}}\n`,
    java: `import java.util.*;\n\nclass ${className} {\n    public ${className}(${java(constructorParameters)}) {\n    }\n${methods.map((m) => `\n    public ${javaType(m.returns, true)} ${m.name}(${java(m.parameters)}) {${returnLine(m.returns, 'java', '        ')}\n    }\n`).join('')}}\n`,
    go: `package main\n\ntype ${className} struct {\n}\n\nfunc Constructor(${goParameters(constructorParameters)}) ${className} {\n    return ${className}{}\n}\n${methods.map((m) => `\nfunc (this *${className}) ${capitalize(m.name)}(${goParameters(m.parameters)}) ${goType(m.returns)}${m.returns === 'void' ? '' : ' '}{${returnLine(m.returns, 'go', '    ')}\n}\n`).join('')}`,
  };
}
