import { fetchEvents, fetchSongs } from '../lib/contentApi'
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
  const [events, threads, songs] = await Promise.all([
    readCatalog(fetchEvents),
    readCatalog(fetchThreads),
    readCatalog(() => fetchSongs()),
  ])
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.write(buildSitemapXml({ events, threads, songs }))
  res.end()
  return { props: {} }
}
