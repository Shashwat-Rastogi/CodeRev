import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Lexend, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { MotionConfig } from 'framer-motion';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import AppShell from '@/components/pwa/AppShell';
import { captureInstallPrompt } from '@/components/pwa/captureInstallPrompt';
import { IntroOverlay } from '@/components/intro/IntroOverlay';
import { INTRO_GATE_SCRIPT } from '@/components/intro/introGate';
import { getSiteUrl } from '@/lib/site';

const lexend = Lexend({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-lexend',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-space-grotesk',
});

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'AlgoLamp — DSA & Competitive Programming',
    template: '%s | AlgoLamp',
  },
  description:
    'Practice DSA, execute code in 5 languages, get guided code reviews and hints, compete in rated contests, and prepare for technical interviews — all in one platform.',
  keywords: ['DSA', 'competitive programming', 'coding practice', 'code review', 'interview prep', 'LeetCode alternative'],
  // No title, description or url here: every page inherits this object and fills those in from its own metadata.
  openGraph: {
    type: 'website',
    siteName: 'AlgoLamp',
  },
  twitter: {
    card: 'summary',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'AlgoLamp',
    statusBarStyle: 'black',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f1117',
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`dark ${lexend.variable} ${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      data-theme="amber"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('coderev-theme');document.documentElement.dataset.theme=t==='classic'?'classic':'amber';}catch(e){document.documentElement.dataset.theme='amber';}})();`,
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: captureInstallPrompt }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_GATE_SCRIPT }} />
      </head>
      <body
        className="min-h-screen antialiased flex flex-col font-sans"
      >
        {/* First in the page and outside it: page content is streamed in after the navbar and a loading screen. */}
        <IntroOverlay />
        <ThemeProvider>
          <AuthProvider>
            <MotionConfig reducedMotion="user">
              <ToastProvider>
                <div className="flex flex-col min-h-screen">
                  <Navbar />
                  <main className="flex-1">{children}</main>
                  <Footer />
                </div>
                <AppShell />
              </ToastProvider>
            </MotionConfig>
          </AuthProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
