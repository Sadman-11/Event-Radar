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
  async redirects() {
    return [{ source: '/submit', destination: '/create', permanent: true }];
  },
};

export default nextConfig;
