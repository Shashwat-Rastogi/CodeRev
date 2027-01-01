import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Defend Your Code',
  description: 'Prove you understand the code you got accepted. AlgoLamp changes one small thing in it, and you find the input that breaks it.',
  alternates: { canonical: '/defend' },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
