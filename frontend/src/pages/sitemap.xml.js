import { fetchEvents } from '../lib/contentApi'
import { buildSitemapXml } from '../lib/crawl'
import { fetchThreads } from '../lib/forumApi'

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
  const [events, threads] = await Promise.all([
    readCatalog(fetchEvents),
    readCatalog(fetchThreads),
  ])
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.write(buildSitemapXml({ events, threads }))
  res.end()
  return { props: {} }
}
