import visualizerData from '@/public/data/visualizers.json';

/**
 * Lessons belong to a question by its slug. The ids in visualizers.json come from one
 * database and mean nothing in another, so never match on them.
 */
export const visualizerSlug = (lessonPath: string) => lessonPath.split('/').filter(Boolean).pop() ?? '';

export const VISUALIZED_SLUGS: string[] = Object.values(visualizerData).map((entry) => visualizerSlug(entry.lessonPath));
