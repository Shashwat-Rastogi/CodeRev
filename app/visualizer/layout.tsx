import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Algorithm Visualizer',
  description:
    'Step through sorting, graph, tree, and dynamic programming algorithms interactively in real time.',
  alternates: { canonical: '/visualizer' },
};

export default function VisualizerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
