import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Mock Interview',
  description:
    'Simulate timed technical coding interviews with AI follow-up questions and structured rubric feedback.',
  alternates: { canonical: '/mock-interview' },
};

export default function MockInterviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
