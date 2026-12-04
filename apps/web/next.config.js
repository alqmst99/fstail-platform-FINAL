/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const api = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001')
      .replace(/\/+$/, '')
      .replace(/\/api$/, '');
    return [
      { source: '/api/:path*', destination: `${api}/api/:path*` },
    ];
  },
};

module.exports = nextConfig;
