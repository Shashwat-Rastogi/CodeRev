import { VISUALIZED_SLUGS } from '@/lib/visualizerCatalog';
import VisualizerLibrary from './VisualizerLibrary';

const FIRST_LESSON = 'two-sum';

/** The lesson is part of the address, so a refresh or a shared link opens the same one. */
export default async function VisualizerPage({ searchParams }: { searchParams: Promise<{ lesson?: string | string[] }> }) {
  const lesson = [(await searchParams).lesson].flat()[0] ?? '';
  return <VisualizerLibrary initialLesson={VISUALIZED_SLUGS.includes(lesson) ? lesson : FIRST_LESSON} />;
}
