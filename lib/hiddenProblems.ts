/**
 * Questions that stay in the database but are not shown, because the judge runs neither SQL nor shell
 * scripts and so cannot mark an answer. Take a slug out of this list to show the question again.
 */
export const HIDDEN_PROBLEM_SLUGS: string[] = [
  // SQL
  'combine-two-tables', 'second-highest-salary', 'nth-highest-salary', 'rank-scores', 'consecutive-numbers',
  'employees-earning-more-than-their-managers', 'duplicate-emails', 'customers-who-never-order',
  'department-highest-salary', 'department-top-three-salaries', 'delete-duplicate-emails', 'rising-temperature',
  'trips-and-users', 'game-play-analysis-i', 'game-play-analysis-iv', 'managers-with-at-least-5-direct-reports',
  'employee-bonus', 'find-customer-referee', 'investments-in-2016', 'customer-placing-the-largest-number-of-orders',
  'big-countries', 'classes-with-at-least-5-students', 'human-traffic-of-stadium', 'sales-person', 'tree-node',
  'triangle-judgement', 'biggest-single-number', 'not-boring-movies', 'exchange-seats', 'swap-sex-of-employees',
  // Shell
  'word-frequency', 'valid-phone-numbers', 'transpose-file', 'tenth-line',
];

const hidden = new Set(HIDDEN_PROBLEM_SLUGS);

export function isHiddenProblem(slug: string): boolean {
  return hidden.has(slug.toLowerCase());
}

/** Prisma filter that leaves the hidden questions out. */
export const VISIBLE_PROBLEMS = { slug: { notIn: HIDDEN_PROBLEM_SLUGS } };
