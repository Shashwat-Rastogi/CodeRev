import assert from 'node:assert/strict';
import { readableErrors } from '../lib/judge/errors';
import { catalogQueryString, parseCatalogQuery } from '../lib/problemQuery';
import { withReturn } from '../lib/signInLink';

/** The stderr samples are what onlinecompiler.io really returned on 2027-01-01. */
const CPP = [
  'class Solution {',
  'public:',
  '    vector<int> twoSum(vector<int>& nums, int target) {',
  '        unordered_map<int,int> m;',
  '        m.push_back(3);',
  '        return foo;',
  '    }',
  '};',
].join('\n');

const HARNESS_WARNING = [
  'code.cc: At global scope:',
  "code.cc:80:12: warning: 'int __cf_count(int)' defined but not used [-Wunused-function]",
  '   80 |     static void prefix(std::ostream& out, const Tuple& values, int k) { __cf_prefix(out, std::get<0>(values), k); }',
  '      |            ^~~~~~~~~~',
].join('\n');

const compileError = readableErrors([
  "code.cc: In member function 'std::vector<int> Solution::twoSum(std::vector<int>&, int)':",
  "code.cc:5:11: error: 'class std::unordered_map<int, int>' has no member named 'push_back'",
  '    5 | public:',
  '      |           ^        ',
  "code.cc:6:16: error: 'foo' was not declared in this scope",
  '    6 |     vector<int> twoSum(vector<int>& nums, int target) {',
  '      |                ^~~',
  HARNESS_WARNING,
].join('\n'), 'cpp', CPP, 0, false);
assert.equal(compileError, [
  "Line 5: error: 'class std::unordered_map<int, int>' has no member named 'push_back'",
  '5 |         m.push_back(3);',
  '              ^',
  "Line 6: error: 'foo' was not declared in this scope",
  '6 |         return foo;',
  '                   ^',
].join('\n'), 'C++ errors quote the line the student wrote');

const warnings = [
  "code.cc:4:27: warning: comparison of integer expressions of different signedness: 'int' and 'std::vector<int>::size_type' {aka 'long unsigned int'} [-Wsign-compare]",
  '    4 | class Solution {',
  '      |                           ^            ',
  HARNESS_WARNING,
].join('\n');
assert.equal(readableErrors(warnings, 'cpp', CPP, 0, true), '', 'a clean C++ run shows no error box');
assert.equal(readableErrors(`${warnings}\ndbg 5 | 6`, 'cpp', CPP, 0, true), 'dbg 5 | 6', "the program's own stderr stays");
assert.match(
  readableErrors("code.cc:7:5: warning: no return statement in function returning non-void [-Wreturn-type]\n    7 | x\n      | ^", 'cpp', CPP, 0, true),
  /^Line 7: warning: no return statement/,
);
assert.match(
  readableErrors("code.cc:90:5: error: no matching function for call to 'twoSum(int)'", 'cpp', CPP, 0, false),
  /no matching function/,
  'an error outside the student\'s code is still reported',
);
assert.equal(readableErrors('ld: something odd', 'cpp', CPP, 0, false), 'ld: something odd', 'unknown text is kept');

const python = readableErrors([
  'Traceback (most recent call last):',
  '  File "code.py", line 86, in <module>',
  '    __cf_main()',
  '    ~~~~~~~~~^^',
  '  File "code.py", line 80, in __cf_main',
  '    result = target(*args)',
  '  File "code.py", line 13, in twoSum',
  '    return nums[99]',
  '           ~~~~^^^^',
  'IndexError: list index out of range',
].join('\n'), 'python', 'class Solution:\n    def twoSum(self, nums, target):\n        return nums[99]', 10, true);
assert.equal(python, [
  'Traceback (most recent call last):',
  '  File "code.py", line 3, in twoSum',
  '    return nums[99]',
  '           ~~~~^^^^',
  'IndexError: list index out of range',
].join('\n'));
assert.match(readableErrors('  File "code.py", line 13\n    return [0,1\n           ^\nSyntaxError: \'[\' was never closed', 'python', 'a\nb\nc', 10, true), /line 3\n {4}return/);

assert.equal(readableErrors([
  'code.js:2', '  return nums[99].length;', '                  ^', '',
  "TypeError: Cannot read properties of undefined (reading 'length')",
  '    at twoSum (code.js:2:19)', '    at code.js:71:18', '    at Module._compile (node:internal/modules/cjs/loader:1929:14)', '', 'Node.js v24.20.0',
].join('\n'), 'javascript', 'a\nb\nc', 0, true), [
  'code.js:2', '  return nums[99].length;', '                  ^', '',
  "TypeError: Cannot read properties of undefined (reading 'length')", '    at twoSum (code.js:2:19)',
].join('\n'));

assert.equal(readableErrors([
  'java.lang.ArrayIndexOutOfBoundsException: Index 99 out of bounds for length 4', '\tat Solution.twoSum(Main.java:3)',
  '\tat java.base/java.lang.reflect.Method.invoke(Method.java:565)', '\tat Main.run(Main.java:180)', '\tat java.base/java.lang.Thread.run(Thread.java:1474)',
].join('\n'), 'java', 'a\nb\nc\nd', 0, true), 'java.lang.ArrayIndexOutOfBoundsException: Index 99 out of bounds for length 4\n\tat Solution.twoSum(Main.java:3)');

assert.equal(readableErrors([
  'panic: runtime error: index out of range [99] with length 4', '', 'goroutine 1 [running]:', 'main.twoSum({0x1, 0x4, 0x0?}, 0x2?)', '\tcode.go:2 +0x59',
  'reflect.Value.Call({0x536940?})', '\t/usr/local/go/src/reflect/value.go:369 +0xb9', 'main.main()', '\tcode.go:124 +0x38f',
].join('\n'), 'go', 'a\nb\nc', 0, true), 'panic: runtime error: index out of range [99] with length 4\n\ngoroutine 1 [running]:\nmain.twoSum({0x1, 0x4, 0x0?}, 0x2?)\n\tcode.go:2 +0x59');

// The question list's address.
const address = 'search=two+sum&difficulty=visualized&topic=Arrays+%26+Hashing&status=solved&page=3';
assert.equal(catalogQueryString(parseCatalogQuery(new URLSearchParams(address))), address);
assert.equal(catalogQueryString(parseCatalogQuery(new URLSearchParams('difficulty=x&topic=y&status=z&page=-4'))), '');

// Where sign-in returns to.
assert.equal(withReturn('/login', '/problems/two-sum'), '/login?next=%2Fproblems%2Ftwo-sum');
for (const from of [null, '', '/', '/login', '/register', '/login/link', '/mobile/login', 'https://evil.example', '//evil.example', '/\\evil.example']) {
  assert.equal(withReturn('/login', from), '/login', String(from));
}

console.log('Readable errors, list address and sign-in return: ALL PASSED');
