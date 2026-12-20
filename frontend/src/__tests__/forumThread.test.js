jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'ru',
    defaultLocale: 'en-GB',
    isReady: true,
    query: { id: '4' },
    asPath: '/forum/4',
  }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: jest.fn(async (locale) => ({ _nextI18Next: { initialLocale: locale } })),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.', siteDescription: 'Official band site' }),
}))

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))

jest.mock('../lib/forumApi', () => ({
  fetchThread: jest.fn(),
  fetchThreadPosts: jest.fn(),
  createPost: jest.fn(),
  editPost: jest.fn(),
}))

import { render, screen } from '@testing-library/react'

import ForumThread, { getServerSideProps } from '../pages/forum/[id]'
import { fetchThread, fetchThreadPosts } from '../lib/forumApi'

const thread = {
  id: 4,
  title: 'Что за образ в «Ловце»',
  excerpt: 'Разбор образа в клипе.',
}

const posts = [{
  id: 1,
  content: 'Hello forum',
  author_name: 'D.E.R.F.',
  created_at: '2026-01-01T10:00:00',
}]

function pageTitle() {
  return document.querySelector('title')?.textContent ?? ''
}

describe('forum thread page', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    document.querySelectorAll('title').forEach((node) => node.remove())
    fetchThread.mockReturnValue(new Promise(() => {}))
    fetchThreadPosts.mockReturnValue(new Promise(() => {}))
  })

  it('uses the thread title in the first HTML', () => {
    render(<ForumThread thread={thread} posts={posts} />)

    expect(pageTitle()).toBe('Что за образ в «Ловце» — D.E.R.F.')
    expect(screen.getByRole('heading', { name: 'Что за образ в «Ловце»' })).toBeInTheDocument()
    expect(screen.getByText('Hello forum')).toBeInTheDocument()
    expect(screen.queryByText('empty.posts')).not.toBeInTheDocument()
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    expect(fetchThread).not.toHaveBeenCalled()
    expect(fetchThreadPosts).not.toHaveBeenCalled()
  })

  it('keeps the forum list title until a thread is known', () => {
    render(<ForumThread />)

    expect(pageTitle()).toBe('pages.forum — D.E.R.F.')
    expect(screen.getByRole('heading', { name: 'pages.forum' })).toBeInTheDocument()
  })
})

describe('forum thread server props', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('loads the thread named by the path before the page renders', async () => {
    fetchThread.mockResolvedValueOnce(thread)
    fetchThreadPosts.mockResolvedValueOnce(posts)

    await expect(getServerSideProps({ params: { id: '4' }, locale: 'ru' })).resolves.toEqual({
      props: {
        thread,
        posts,
        _nextI18Next: { initialLocale: 'ru' },
      },
    })
    expect(fetchThread).toHaveBeenCalledWith('4')
    expect(fetchThreadPosts).toHaveBeenCalledWith('4')
  })

  it('returns not found when the thread is missing', async () => {
    const missing = new Error('missing')
    missing.response = { status: 404 }
    fetchThread.mockRejectedValueOnce(missing)

    await expect(getServerSideProps({ params: { id: '9999' }, locale: 'en-GB' })).resolves.toEqual({
      notFound: true,
    })
    expect(fetchThread).toHaveBeenCalledWith('9999')
  })

  it('still renders when the thread cannot be read', async () => {
    fetchThread.mockRejectedValueOnce(new Error('unavailable'))
    fetchThreadPosts.mockRejectedValueOnce(new Error('unavailable'))

    await expect(getServerSideProps({ params: { id: '4' }, locale: 'ru' })).resolves.toEqual({
      props: {
        thread: null,
        posts: [],
        _nextI18Next: { initialLocale: 'ru' },
      },
    })
  })

  it('refuses a path that is not a thread id', async () => {
    await expect(getServerSideProps({ params: { id: 'lovets' }, locale: 'ru' })).resolves.toEqual({
      notFound: true,
    })
    expect(fetchThread).not.toHaveBeenCalled()
  })
})
