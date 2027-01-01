/**
 * Editorial code must reach the reader whole. Running it against the tests is the job of
 * verify-catalog-judging.ts; this check is quick and catches the damage a careless import does.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readableMath, splitMarkdown } from '../lib/markdownBlocks';

const problems = JSON.parse(fs.readFileSync(path.join(__dirname, '../prisma/seedData/leetcode400.json'), 'utf8')) as Array<{ slug: string; editorial: string }>;
/** Short editorials written for CodeRev that explain the idea without code. */
const NO_CODE = new Set(['number-of-islands', 'longest-increasing-subsequence', 'same-tree']);
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Brackets outside strings and comments must pair up. Text lost from the middle of code breaks this. */
function unbalanced(code: string, label: string): string | null {
  const comments = /Python|Ruby|Shell|Nim/.test(label) ? /#.*$/gm : /\/\*[\s\S]*?\*\/|\/\/.*$/gm;
  const strings = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`/g;
  const open: string[] = [];
  for (const char of code.replace(strings, '""').replace(comments, '')) {
    if ('([{'.includes(char)) open.push(char);
    else if (PAIRS[char] && open.pop() !== PAIRS[char]) return `unexpected ${char}`;
  }
  return open.length ? `unclosed ${open.join('')}` : null;
}

const failures: string[] = [];
let samples = 0;
for (const { slug, editorial } of problems) {
  const blocks = splitMarkdown(editorial);
  const code = blocks.flatMap((block) => (block.kind === 'code' ? block.samples : []));
  if (code.length === 0 && !NO_CODE.has(slug)) failures.push(`${slug}: no code`);
  if (blocks.some((block) => block.kind === 'text' && block.text.includes('```'))) failures.push(`${slug}: code block that never ends`);
  for (const sample of code) {
    samples += 1;
    if (!sample.code.trim()) failures.push(`${slug}: empty ${sample.label}`);
    if (!/^(?:Python3|Java|C\+\+|Go|JavaScript|TypeScript|C#|Kotlin|Swift)$/.test(sample.label)) continue;
    const problem = unbalanced(sample.code, sample.label);
    if (problem) failures.push(`${slug}: ${sample.label} ${problem}`);
  }
}
assert.deepEqual(failures, []);

const blocks = splitMarkdown('Text\n\n#### Python3\n\n```python\nif a < b:\n\n    x\n```\n\n#### Go\n\n```go\n\tx\n```\n\nAfter');
assert.deepEqual(blocks, [
  { kind: 'text', text: 'Text' },
  { kind: 'code', samples: [{ label: 'Python3', code: 'if a < b:\n\n    x' }, { label: 'Go', code: '\tx' }] },
  { kind: 'text', text: 'After' },
]);
assert.equal(splitMarkdown('```python\nnever closed')[0].kind, 'text');
assert.equal(readableMath('0 \\le \\textit{nums}[i] \\lt n_{k-1}'), '0 ≤ nums[i] < n_(k-1)');
assert.equal(readableMath('\\frac{n}{2} \\times \\left\\lfloor x \\right\\rfloor'), 'n/2 × ⌊ x ⌋');
console.log(`Editorials verified: ${samples} code samples in ${problems.length} editorials are whole.`);
