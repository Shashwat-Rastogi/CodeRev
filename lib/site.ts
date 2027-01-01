/** The public address of the site, used for canonical links, robots.txt and the sitemap. */
export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'http://localhost:3000';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

/** Accounts made to test the live site. They work like any other but are left out of public rankings. */
export const TEST_ACCOUNT_EMAIL_SUFFIX = '@algolamp.test';
