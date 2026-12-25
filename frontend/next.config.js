const { i18n } = require('./next-i18next.config')

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const isDev = process.env.NODE_ENV !== 'production'

module.exports = {
  reactStrictMode: true,
  i18n,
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
