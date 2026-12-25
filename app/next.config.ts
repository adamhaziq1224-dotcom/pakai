import type { NextConfig } from 'next'

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  allowedDevOrigins: ['127.0.0.1'],
}
export default config
