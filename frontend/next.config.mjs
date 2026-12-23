/** @type {import('next').NextConfig} */
const backendTarget =
  process.env.BACKEND_INTERNAL_URL ||
  (process.env.NODE_ENV === 'production' ? 'http://backend:4000' : 'http://127.0.0.1:4000');

const isProd = process.env.NODE_ENV === 'production';

// The browser uploads straight to object storage using a presigned URL, so the CSP must allow
// that storage origin. It is read from the same S3_PUBLIC_ENDPOINT the backend signs URLs for
// (set it on the frontend service too). CSP_CONNECT_EXTRA adds more origins, space separated.
function originOf(value) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}
const extraConnectOrigins = [
  originOf(process.env.S3_PUBLIC_ENDPOINT),
  ...(process.env.CSP_CONNECT_EXTRA || '').split(/\s+/).map(originOf),
].filter(Boolean);
const localConnectOrigins = isProd
  ? 'http://localhost:4000 http://localhost:9000 http://127.0.0.1:4000 http://127.0.0.1:9000 http://backend:4000 http://minio:9000'
  : 'http://localhost:* http://127.0.0.1:* http://backend:* http://minio:*';
const connectSrc = ["'self'", localConnectOrigins, ...extraConnectOrigins].join(' ');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Hides the round "N" button Next.js shows while developing
  devIndicators: false,
  output: 'standalone',
  // The default is 30 s, which cut off slow AI answers. Each outer limit is longer than the one inside it:
  // AI step 45 s < backend 60 s (ML_REQUEST_TIMEOUT_MS) < this proxy 75 s < browser 90 s (AI_TIMEOUT_MS).
  experimental: { proxyTimeout: 75_000 },
  async rewrites() {
    return [
      {
        source: '/api/backend/:path*',
        destination: `${backendTarget}/:path*`,
      },
    ];
  },
  async headers() {
    const securityHeaders = [
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      {
        key: 'X-Frame-Options',
        value: 'DENY',
      },
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
      },
      {
        key: 'Cross-Origin-Opener-Policy',
        value: 'same-origin',
      },
      {
        key: 'Cross-Origin-Resource-Policy',
        value: 'same-origin',
      },
      {
        key: 'Content-Security-Policy',
        value: [
          "default-src 'self'",
          isProd
            ? "script-src 'self' 'unsafe-inline'"
            : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          `connect-src ${connectSrc}`,
          "frame-ancestors 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; '),
      },
    ];

    if (isProd) {
      securityHeaders.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains',
      });
    }

    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
