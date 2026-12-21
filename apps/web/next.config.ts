import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@lms/shared'],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  async rewrites() {
    const rawInternal =
      process.env.API_INTERNAL_URL?.trim() ||
      `http://127.0.0.1:${process.env.API_PORT || '4000'}/api/v1`;
    const apiOrigin = rawInternal.replace(/\/api\/v1\/?$/, '');
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: '/api/docs',
        destination: `${apiOrigin}/api/docs`,
      },
      {
        source: '/api/docs/:path*',
        destination: `${apiOrigin}/api/docs/:path*`,
      },
      {
        source: '/api/docs.json',
        destination: `${apiOrigin}/api/docs.json`,
      },
      {
        source: '/uploads/:path*',
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
