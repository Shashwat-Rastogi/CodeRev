import type { Metadata } from 'next';
import { IntroOverlay } from '@/components/intro/IntroOverlay';
import { HeroSection } from '@/components/landing/HeroSection';
import { MonacoPreviewDemo } from '@/components/landing/MonacoPreviewDemo';
import { CoreFeaturesGrid } from '@/components/landing/CoreFeaturesGrid';
import { FaqAndTestimonials } from '@/components/landing/FaqAndTestimonials';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AlgoLamp',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web',
    description:
      'Mistake-driven DSA practice platform with automated submission diagnosis, spaced repetition revision cards, algorithm visualizers, and 5-language code execution.',
  };

  return (
    <div
      className="min-h-screen theme-hero-bg overflow-x-hidden relative"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <IntroOverlay />

      {/* 1. Hero Section */}
      <HeroSection />

      {/* 2. Interactive Monaco Preview and review demo */}
      <MonacoPreviewDemo />

      {/* 3. Core Features Grid */}
      <CoreFeaturesGrid />

      {/* 4. Stats, FAQ & CTA */}
      <FaqAndTestimonials />
    </div>
  );
}
