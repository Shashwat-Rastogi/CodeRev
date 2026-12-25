import type { Metadata } from 'next';
import { Lexend } from 'next/font/google';
import { MotionConfig } from 'framer-motion';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import { Analytics } from '@vercel/analytics/next';

const lexend = Lexend({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

function resolveMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'http://localhost:3000';
  try {
    return new URL(raw);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: 'CodeRev — DSA & Competitive Programming',
    template: '%s | CodeRev',
  },
  description:
    'Practice DSA, execute code in 5 languages, get guided code reviews and hints, compete in rated contests, and prepare for technical interviews — all in one platform.',
  keywords: ['DSA', 'competitive programming', 'coding practice', 'code review', 'interview prep', 'LeetCode alternative'],
  openGraph: {
    title: 'CodeRev',
    description: 'DSA and competitive programming platform',
    type: 'website',
    siteName: 'CodeRev',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CodeRev — DSA & Competitive Programming',
    description:
      'Practice DSA, execute code in 5 languages, get guided code reviews and hints, compete in rated contests, and prepare for technical interviews.',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${lexend.variable} bg-[#08080a] text-stone-100 min-h-screen antialiased flex flex-col font-sans`}
      >
        <AuthProvider>
          <MotionConfig reducedMotion="user">
            <ToastProvider>
              <div className="flex flex-col min-h-screen">
                <Navbar />
                <main className="flex-1">{children}</main>
                <Footer />
              </div>
            </ToastProvider>
          </MotionConfig>
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
