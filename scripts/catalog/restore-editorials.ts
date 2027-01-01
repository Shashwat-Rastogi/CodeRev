/**
 * Rebuilds the imported editorials from doocs/leetcode (CC BY-SA 4.0).
 *
 * The first import cleaned the page as HTML, which also deleted everything between `<` and `>` inside
 * the code: `List<Integer>` became `List` and whole loops disappeared. Here code is copied untouched
 * and only the prose around it is cleaned.
 *
 *   git clone --depth 1 https://github.com/doocs/leetcode /tmp/doocs
 *   npx tsx scripts/catalog/restore-editorials.ts /tmp/doocs
 *
 * Files in scripts/catalog/editorials/ win over the import: `<slug>.md` is a whole editorial, and
 * `<slug>.<fence>` (for example `two-sum.python`) replaces the code of one language.
 */
import fs from 'node:fs';
import path from 'node:path';

interface Problem { slug: string; frontendId?: string | number; id: string; title: string; editorial: string }

const root = path.join(__dirname, '../..');
const fixesDir = path.join(__dirname, 'editorials');
const datasetPath = path.join(root, 'prisma/seedData/leetcode400.json');
const corpusPath = path.join(root, 'prisma/seedData/freemodel-question-corpus.jsonl');
const FENCE = /^( *)```([^\n]*)\n([\s\S]*?)^ *``` *$/gm;
const LANGUAGE_SECTION = /^#### [^\n]+\n+```(\w+)\n([\s\S]*?)^``` *\n*/gm;

function cleanProse(text: string): string {
  return text
    .replace(/<!-- thinking:start -->[\s\S]*?<!-- thinking:end -->/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?(?:p|img|br|div)\b[^>]*>/gi, '');
}

export function convert(markdown: string): string | null {
  const solution = markdown.match(/<!-- solution:start -->([\s\S]*?)<!-- solution:end -->/)?.[1];
  if (!solution) return null;
  let result = '';
  let position = 0;
  for (const match of solution.matchAll(FENCE)) {
    const [whole, indent, language, code] = match;
    result += cleanProse(solution.slice(position, match.index));
    const body = code.split('\n').map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line)).join('\n');
    result += `\`\`\`${language.trim()}\n${body.trimEnd()}\n\`\`\``;
    position = match.index! + whole.length;
  }
  result += cleanProse(solution.slice(position));
  // Blank lines inside code are kept, so only collapse them in the prose.
  return result.split(/(^```[\s\S]*?^```$)/m).map((part, index) => (index % 2 ? part : part.replace(/\n{3,}/g, '\n\n'))).join('').trim();
}

function applyFixes(slug: string, editorial: string): string {
  const whole = path.join(fixesDir, `${slug}.md`);
  if (fs.existsSync(whole)) return fs.readFileSync(whole, 'utf8').trim();
  return editorial.replace(LANGUAGE_SECTION, (section, language, code) => {
    const fix = path.join(fixesDir, `${slug}.${language}`);
    return fs.existsSync(fix) ? section.replace(code, () => `${fs.readFileSync(fix, 'utf8').trimEnd()}\n`) : section;
  });
}

function main() {
  const source = process.argv[2];
  if (!source) throw new Error('Give the path of a doocs/leetcode clone');
  const folders = new Map<number, string>();
  const solutions = path.join(source, 'solution');
  for (const range of fs.readdirSync(solutions).filter((name) => /^\d{4}-\d{4}$/.test(name))) {
    for (const folder of fs.readdirSync(path.join(solutions, range))) folders.set(parseInt(folder, 10), path.join(solutions, range, folder));
  }

  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8')) as Problem[];
  const editorials = new Map<string, string>();
  for (const problem of dataset) {
    const own = !/^(?:#{2,3} Solution|### 方法)/.test(problem.editorial);
    const file = path.join(folders.get(Number(problem.frontendId ?? problem.id)) ?? '', 'README_EN.md');
    const restored = own ? problem.editorial : convert(fs.readFileSync(file, 'utf8'));
    if (!restored) throw new Error(`${problem.slug}: no solution in ${file}`);
    problem.editorial = applyFixes(problem.slug, restored);
    editorials.set(problem.slug, problem.editorial);
  }
  fs.writeFileSync(datasetPath, `${JSON.stringify(dataset, null, 2)}\n`);

  // The corpus repeats each editorial for the AI tutor, in the layout of build-freemodel-corpus.ts.
  const corpus = fs.readFileSync(corpusPath, 'utf8').trim().split('\n').map((line) => {
    const entry = JSON.parse(line);
    const editorial = editorials.get(entry.metadata.slug);
    if (!editorial) return line;
    const answer = entry.messages.find((message: { role: string }) => message.role === 'assistant');
    const rest = answer.content.indexOf('\n\n\nReference implementations by language:');
    if (rest < 0) throw new Error(`${entry.metadata.slug}: unexpected corpus layout`);
    answer.content = editorial + answer.content.slice(rest);
    entry.canonical.editorial = editorial;
    return JSON.stringify(entry);
  });
  fs.writeFileSync(corpusPath, `${corpus.join('\n')}\n`);
  console.log(`${editorials.size} editorials written.`);
}

main();
