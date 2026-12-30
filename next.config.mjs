/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The project's own rules live in CLAUDE.md.
  agentRules: false,
  devIndicators: false,
  // Fonts for generated share images are read from disk at request time.
  outputFileTracingIncludes: { '/[locale]/**': ['./fonts/share/*.ttf'] },
};

export default nextConfig;
