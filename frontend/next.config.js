const { i18n } = require('./next-i18next.config')

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

module.exports = {
  reactStrictMode: true,
  i18n,
  async redirects() {
    return [
      {
        source: '/en-GB',
        destination: '/',
        permanent: true,
        locale: false,
      },
      {
        source: '/en-GB/:path*',
        destination: '/:path*',
        permanent: true,
        locale: false,
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/media/:path+',
        destination: `${apiBase}/media/:path+`,
      },
    ]
  },
}
