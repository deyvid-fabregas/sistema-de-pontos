import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@sentry/nextjs"],
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ] }];
  },
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  ...(process.env.NODE_ENV !== 'production' && {
    allowedDevOrigins: (process.env.DEV_ALLOWED_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean),
  }),
};

export default nextConfig;
