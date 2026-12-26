import './load-env';
import assert from 'node:assert/strict';
import { executeCode } from '../lib/piston';

interface ExecCase {
  name: string;
  language: string;
  code: string;
  stdin?: string;
  expectedVerdict: string | string[];
  expectedOutput?: string;
}

const CASES: ExecCase[] = [
  {
    name: 'Python valid',
    language: 'python',
    stdin: '5 7',
    expectedVerdict: 'Accepted',
    expectedOutput: '12',
    code: 'import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)',
  },
  {
    name: 'Python empty stdin',
    language: 'python',
    stdin: '',
    expectedVerdict: 'Accepted',
    expectedOutput: '0',
    code: 'import sys\ndata = sys.stdin.read().strip()\nprint(len(data))',
  },
  {
    name: 'Python runtime error',
    language: 'python',
    expectedVerdict: 'Runtime Error',
    code: 'raise RuntimeError("v4 test failure")',
  },
  {
    name: 'Python infinite loop TLE',
    language: 'python',
    expectedVerdict: ['TLE', 'Time Limit Exceeded', 'Runtime Error'],
    code: 'while True:\n    pass',
  },
  {
    name: 'C++ valid',
    language: 'cpp',
    stdin: '8 9',
    expectedVerdict: 'Accepted',
    expectedOutput: '17',
    code: '#include <iostream>\nint main() { int a, b; std::cin >> a >> b; std::cout << a + b; }',
  },
  {
    name: 'C++ syntax error',
    language: 'cpp',
    expectedVerdict: 'Compilation Error',
    code: 'int main() { broken_syntax ',
  },
  {
    name: 'JavaScript valid',
    language: 'javascript',
    stdin: '10 25',
    expectedVerdict: 'Accepted',
    expectedOutput: '35',
    code: "const fs = require('fs'); const [a, b] = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number); console.log(a + b);",
  },
  {
    name: 'JavaScript runtime error',
    language: 'javascript',
    expectedVerdict: 'Runtime Error',
    code: 'throw new Error("v4 js test error");',
  },
  {
    name: 'Java valid',
    language: 'java',
    stdin: '11 13',
    expectedVerdict: 'Accepted',
    expectedOutput: '24',
    code: 'import java.util.*; public class Main { public static void main(String[] args) { Scanner s = new Scanner(System.in); System.out.print(s.nextInt() + s.nextInt()); } }',
  },
  {
    name: 'Go valid',
    language: 'go',
    stdin: '14 16',
    expectedVerdict: 'Accepted',
    expectedOutput: '30',
    code: 'package main\nimport "fmt"\nfunc main() { var a, b int; fmt.Scan(&a, &b); fmt.Print(a+b) }',
  },
];

async function main() {
  let failures = 0;
  for (const tc of CASES) {
    const res = await executeCode(tc.language, tc.code, tc.stdin || '');
    const allowed = Array.isArray(tc.expectedVerdict) ? tc.expectedVerdict : [tc.expectedVerdict];
    const verdictOk = allowed.includes(res.verdict);
    const outOk = tc.expectedOutput === undefined || res.stdout.trim() === tc.expectedOutput;
    if (verdictOk && outOk) {
      console.log(`PASS ${tc.name}: ${res.verdict}${tc.expectedOutput ? ` (${res.stdout.trim()})` : ''}`);
    } else {
      failures += 1;
      console.error(`FAIL ${tc.name}: expected ${allowed.join('|')} ${tc.expectedOutput || ''}, got ${res.verdict} ${JSON.stringify(res.stdout)}`);
    }
  }
  assert.equal(failures, 0, `5-language V4 execution matrix had ${failures} failure(s)`);
  console.log(`V4 5-language execution matrix: ${CASES.length}/${CASES.length} PASSED`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
