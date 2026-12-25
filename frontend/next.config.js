const { i18n } = require('./next-i18next.config')

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
const catalogApiBase = process.env.CATALOG_API_BASE_URL || ''

const isDev = process.env.NODE_ENV !== 'production'

module.exports = {
  reactStrictMode: true,
  i18n,
  eslint: {
    ignoreDuringBuilds: true,
  },
  env: {
    CATALOG_API_BASE_URL: catalogApiBase,
  },
  async rewrites() {
    if (!isDev) return []
    return [
      {
        source: '/api/:path*',
        destination: `${apiBase}/api/:path*`,
      },
      {
        source: '/media/:path+',
        destination: `${apiBase}/media/:path+`,
      },
    ]
  },
}
