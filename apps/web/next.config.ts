import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@lms/shared'],
  serverExternalPackages: [
    '@lms/api',
    '@prisma/client',
    'bcryptjs',
    'cookie-parser',
    'cors',
    'dotenv',
    'exceljs',
    'express',
    'express-rate-limit',
    'helmet',
    'jsonwebtoken',
    'multer',
    'nodemailer',
    'pdfkit',
    'sanitize-html',
    'swagger-jsdoc',
    'swagger-ui-express',
  ],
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
    return [];
  },
};

export default nextConfig;
