export const GITHUB_URL = 'https://github.com/Sadman-11/Event-Radar';

/** The public address, used for share links and metadata. Set NEXT_PUBLIC_SITE_URL once a real address exists. */
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}
