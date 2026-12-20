import { fetchEvents, fetchSongs } from '../lib/contentApi'
import { buildSitemapXml } from '../lib/crawl'

export default function SitemapXml() {
  return null
}

async function readCatalog(loader) {
  try {
    return await loader()
  } catch {
    return []
  }
}

export async function getServerSideProps({ res }) {
  const [events, songs] = await Promise.all([
    readCatalog(fetchEvents),
    readCatalog(fetchSongs),
  ])
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.write(buildSitemapXml({ events, songs }))
  res.end()
  return { props: {} }
}
