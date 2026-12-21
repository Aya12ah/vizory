import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  trailingSlash: false,
  poweredByHeader: false,
  // Danny's law lookup app (public/lov/) and backgammon game (public/backgammon/) are finished static
  // apps (not built by Next), shown in a window on the front page (src/components/HomeWordmark.tsx).
  // They are kept out of search engines with a header, so their own files stay unchanged.
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    return [
      { source: '/lov/:path*', headers: noindex },
      { source: '/backgammon/:path*', headers: noindex },
    ];
  },
};

export default createMDX()(nextConfig);
