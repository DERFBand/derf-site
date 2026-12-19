import { buildRobotsTxt } from '../lib/crawl'

export default function RobotsTxt() {
  return null
}

export async function getServerSideProps({ res }) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.write(buildRobotsTxt())
  res.end()
  return { props: {} }
}
