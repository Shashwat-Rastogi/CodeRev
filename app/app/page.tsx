import type { Metadata } from 'next';
import Image from 'next/image';
import InstallPanel from '@/components/pwa/InstallPanel';

const description = 'Install AlgoLamp on Android, iPhone, iPad, Windows or Mac. Free, with no app store needed.';

export const metadata: Metadata = {
  title: 'Get the App',
  description,
  alternates: { canonical: '/app' },
  openGraph: { title: 'Get the AlgoLamp app', description, url: '/app' },
};

const DEVICES = [
  {
    name: 'Android',
    steps: ['Open this page in Chrome', 'Tap the three-dot menu', 'Tap "Add to Home screen", then "Install"'],
  },
  {
    name: 'iPhone and iPad',
    steps: ['Open this page in Safari', 'Tap the Share button (on newer iPhones it is inside the three-dot menu)', 'Tap "Add to Home Screen", then "Add"'],
  },
  {
    name: 'Windows, Mac and Linux',
    steps: ['Open this page in Chrome or Edge', 'Click the install icon at the right of the address bar', 'Click "Install"'],
  },
  {
    name: 'Mac with Safari',
    steps: ['Open this page in Safari', 'Open the File menu', 'Click "Add to Dock", then "Add"'],
  },
];

export default function GetTheAppPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <Image src="/icons/icon-192.png" alt="" width={72} height={72} unoptimized />
      <h1 className="mt-6 text-3xl font-semibold tracking-tight theme-text sm:text-4xl">Get the AlgoLamp app</h1>
      <p className="mt-3 max-w-xl leading-relaxed theme-muted">
        AlgoLamp gets its own icon and opens in its own window. It uses the same account and progress as the website, and it updates by itself.
      </p>
      <div className="mt-8">
        <InstallPanel />
      </div>
      <h2 className="mt-10 text-lg font-semibold theme-text">How to install</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {DEVICES.map((device) => (
          <section key={device.name} className="rounded-lg border theme-border theme-card p-5">
            <h3 className="font-semibold theme-text">{device.name}</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm theme-muted">
              {device.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
