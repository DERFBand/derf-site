const { i18n } = require('./next-i18next.config')

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

module.exports = {
  reactStrictMode: true,
  i18n,
  async rewrites() {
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
