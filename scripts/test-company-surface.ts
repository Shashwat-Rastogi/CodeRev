import fs from 'node:fs';

const directory = fs.readFileSync('app/company/CompanyDirectory.tsx', 'utf8');
const detail = fs.readFileSync('app/company/[slug]/CompanyDetail.tsx', 'utf8');

if (/system\s+design\s+evaluator/i.test(directory)) {
  throw new Error('Company directory must not contain the system-design evaluator surface.');
}
if (!directory.includes('View Question Bank') || !directory.includes('question banks')) {
  throw new Error('Company directory must remain an explicit coding question-bank surface.');
}
if (!detail.includes('Solve') || !detail.includes('Difficulty')) {
  throw new Error('Company detail must expose searchable coding questions.');
}

// The catalog has no real data on how often a company asks a question, so none may be shown.
if (/frequency/i.test(detail)) {
  throw new Error('Company detail must not show interview frequency without real data behind it.');
}

console.log('Company surface verification: evaluator removed and question-bank workflow preserved.');
