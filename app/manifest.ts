import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'AlgoLamp',
    short_name: 'AlgoLamp',
    description: 'Practise coding problems, watch algorithms run step by step, and revise your mistakes.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0f1117',
    theme_color: '#0f1117',
    categories: ['education', 'developer'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Phones and computers show these in the install window.
    screenshots: [
      { src: '/icons/screenshot-phone.png', sizes: '780x1688', type: 'image/png', form_factor: 'narrow', label: 'Algorithm visualiser on a phone' },
      { src: '/icons/screenshot-computer.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: 'Algorithm visualiser on a computer' },
    ],
    // Long-press the app icon to jump straight to one of these.
    shortcuts: [
      { name: 'Problems', url: '/problems' },
      { name: 'Revision Deck', url: '/revision' },
      { name: 'Visualizer', url: '/visualizer' },
    ],
  };
}
