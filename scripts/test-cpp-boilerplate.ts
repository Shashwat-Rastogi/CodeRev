import './load-env';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { prisma } from '../lib/prisma';
import { standardizeCppStarterCode, UNIVERSAL_CPP_HEADER } from '../lib/cppTemplate';
import { GET as getProblemById } from '../app/api/problems/[id]/route';
import { executeCode } from '../lib/piston';

const REQUIRED_TOPICS = [
  'Arrays',
  'Binary Search',
  'String',
  'Linked List',
  'Stack',
  'Tree',
  'Backtracking',
  'Dynamic Programming',
  'Greedy',
  'Sorting',
];

async function run() {
  // 1. Unit tests for canonical normalizer
  const twoSumLegacy = `#include <vector>\n#include <unordered_map>\n\nclass Solution {\npublic:\n    std::vector<int> twoSum(std::vector<int>& nums, int target) {\n        return {};\n    }\n};`;
  const twoSumStd = standardizeCppStarterCode(twoSumLegacy);
  assert.ok(twoSumStd.startsWith(UNIVERSAL_CPP_HEADER), 'Must start with universal header');
  assert.ok(!/\bstd::/.test(twoSumStd), 'Must not contain std::');
  assert.ok(twoSumStd.includes('vector<int> twoSum(vector<int>& nums, int target)'), 'Must preserve signature');
  assert.ok(!twoSumStd.includes('#include <vector>'), 'Must remove individual headers');

  const emptyStd = standardizeCppStarterCode('');
  assert.ok(emptyStd.startsWith(UNIVERSAL_CPP_HEADER));
  console.log('  ✓ Unit tests: standardizeCppStarterCode passed');

  // 2. Database + API verification across 10 topics
  const problems = await prisma.problem.findMany({
    select: { id: true, slug: true, title: true, difficulty: true, topicTags: true },
    take: 150,
  });

  const sampled: typeof problems = [];
  for (const topic of REQUIRED_TOPICS) {
    const match = problems.find(
      (p) => p.topicTags.toLowerCase().includes(topic.toLowerCase()) && !sampled.some((s) => s.id === p.id),
    );
    if (match) sampled.push(match);
  }
  assert.ok(sampled.length >= 8, `Expected at least 8 topic samples, got ${sampled.length}`);

  for (const prob of sampled) {
    const res = await getProblemById(new NextRequest(`http://localhost:3000/api/problems/${prob.slug}`), {
      params: Promise.resolve({ id: prob.slug }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    const cpp = (json.codeTemplates as Array<{ language: string; code: string }>).find(
      (t) => t.language.toLowerCase() === 'cpp',
    );
    assert.ok(cpp, `${prob.slug} must have cpp template`);
    assert.ok(cpp.code.startsWith('#include <bits/stdc++.h>\nusing namespace std;'), `${prob.slug} missing universal header`);
    assert.ok(!/\bstd::/.test(cpp.code), `${prob.slug} still contains std::`);
  }
  console.log(`  ✓ API & DB verification: ${sampled.length} problems across topics standardized`);

  // 3. Compiler verification with <bits/stdc++.h>
  const compileCheck = await executeCode(
    'cpp',
    `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    vector<int> v = {3, 1, 2};\n    sort(v.begin(), v.end());\n    cout << v[0] + v[2];\n    return 0;\n}`,
    '',
  );
  assert.equal(compileCheck.verdict, 'Accepted', `Expected Accepted, got ${compileCheck.verdict}: ${compileCheck.stderr}`);
  assert.equal(compileCheck.stdout.trim(), '4');
  console.log('  ✓ Live GCC compiler verification with <bits/stdc++.h> + using namespace std; passed');

  await prisma.$disconnect();
  console.log('Global C++ Boilerplate Standardization Suite: ALL PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
