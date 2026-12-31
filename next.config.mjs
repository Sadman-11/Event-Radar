/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The project's own rules live in CLAUDE.md.
  agentRules: false,
  devIndicators: false,
  // Posters. The browser makes them smaller first, and Vercel takes at most 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4.2mb' } },
  // Fonts for generated share images are read from disk at request time.
  outputFileTracingIncludes: { '/[locale]/**': ['./fonts/share/*.ttf'], '/og/**': ['./fonts/share/*.ttf'] },
  // The old admin and submit pages keep everything in the visitor's own browser, so on a live
  // site a submission would reach nobody. Closed there until Phases 4 and 6 replace them.
  async redirects() {
    if (process.env.NODE_ENV !== 'production') return [];
    return ['/admin', '/submit'].map((source) => ({ source, destination: '/', permanent: false }));
  },
};

export default nextConfig;
