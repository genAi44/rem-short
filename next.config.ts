import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // These must stay external: they contain native binaries / large webpack configs
  // that must not be re-bundled by Next.js.
  serverExternalPackages: [
    '@remotion/bundler',
    '@remotion/renderer',
    '@remotion/compositor-linux-x64-gnu',
    '@remotion/compositor-linux-x64-musl',
    '@remotion/compositor-darwin-x64',
    '@remotion/compositor-darwin-arm64',
    '@remotion/compositor-win32-x64-msvc',
    '@sparticuz/chromium',
    'esbuild',
  ],
  // Remotion bundles the entry with its own webpack pipeline at render time,
  // so we can safely allow big API payloads (project JSON + audio refs).
  experimental: {
    serverActions: { bodySizeLimit: '10mb' },
  },
};

export default nextConfig;
