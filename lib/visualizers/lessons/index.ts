import type { Lesson } from '../types';
import { arrayLessons } from './arrays';
import { backtrackingLessons } from './backtracking';
import { bitLessons } from './bits';
import { dpLessons } from './dp';
import { graphLessons } from './graphs';
import { greedyLessons } from './greedy';
import { gridLessons } from './grids';
import { listLessons } from './lists';
import { stackLessons } from './stacks';
import { treeLessons } from './trees';

export const lessons: Lesson[] = [
  ...arrayLessons,
  ...greedyLessons,
  ...bitLessons,
  ...dpLessons,
  ...listLessons,
  ...stackLessons,
  ...treeLessons,
  ...backtrackingLessons,
  ...graphLessons,
  ...gridLessons,
];

const bySlug = new Map(lessons.map((item) => [item.slug, item]));

/** Accepts a slug or a catalog path such as "/dp/maximal-square". */
export function getLesson(slugOrPath: string): Lesson | undefined {
  return bySlug.get(slugOrPath.split('/').filter(Boolean).pop()?.toLowerCase() || '');
}
