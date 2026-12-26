import type { NextConfig } from 'next'

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  allowedDevOrigins: ['127.0.0.1'],
  // The photo cleaner is large and changes rarely, so a browser fetches it once a month at most.
  headers: async () => [{ source: '/clean/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] }],
}
export default config
