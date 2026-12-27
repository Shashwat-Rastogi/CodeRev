import assert from 'node:assert/strict';
import { buildWeeklyReport } from '../lib/weeklyReport';

const idle = buildWeeklyReport({
  userName: 'Asha', submissions: 0, accepted: 0, solvedProblems: 0, streak: 0, dueCards: 0, topics: [],
});
assert.match(idle.summary, /no judged submissions/);
assert.doesNotMatch(JSON.stringify(idle), /accepted|-day streak/, 'An empty week must not claim any achievement');

const active = buildWeeklyReport({
  userName: 'Asha', submissions: 5, accepted: 3, solvedProblems: 2, streak: 0, dueCards: 1,
  topics: [
    { topic: 'Two Pointers', attempts: 3, accepted: 3 },
    { topic: 'Backtracking', attempts: 2, accepted: 0 },
  ],
});
assert.match(active.summary, /solved 2 problems with 3 of 5 submissions accepted/);
assert.deepEqual(active.strengths, ['Two Pointers: 3 of 3 submissions accepted.']);
assert.deepEqual(active.focusAreas, ['Backtracking: 2 of 2 submissions missed.']);
assert.deepEqual(active.recommendations, [
  'Review 1 due revision card.',
  'Retry a problem you missed in Backtracking.',
  'Solve one problem today to start a streak.',
]);

console.log('Weekly report checks passed.');
