import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: {
      userAgent: '*',
      // Google runs the page's scripts, so it has to reach the public data they load.
      // next.config.js marks every /api/ response noindex, so the data itself stays out of search.
      allow: ['/', '/api/problems', '/api/company', '/api/contests', '/api/leaderboard', '/api/pattern-drill', '/api/catch-the-bug'],
      disallow: ['/api/', '/admin/', '/mobile/'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
