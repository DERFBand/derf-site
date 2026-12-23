import { render, screen } from '@testing-library/react'

import Admin from '../pages/admin'

const mockReplace = jest.fn()

jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => <>{children}</>,
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children }) => <a href={href}>{children}</a>,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({
    locale: 'en-GB',
    query: { tab: 'catalog' },
    replace: mockReplace,
    pathname: '/admin',
  }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
  }),
}))

jest.mock('next-i18next/serverSideTranslations', () => ({
  serverSideTranslations: async () => ({}),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, username: 'admin', is_superuser: true },
    loading: false,
  }),
}))

jest.mock('../components/admin/AdminPhotosPanel', () => ({
  __esModule: true,
  default: () => <div data-testid="panel-photos" />,
}))

jest.mock('../components/admin/AdminCatalogPanel', () => ({
  __esModule: true,
  default: () => <div data-testid="panel-catalog" />,
}))

jest.mock('../components/admin/AdminUsersPanel', () => ({
  __esModule: true,
  default: () => <div data-testid="panel-users" />,
}))

describe('Admin page', () => {
  it('renders catalogue and users tabs for a superuser', () => {
    render(<Admin />)
    expect(screen.getByTestId('panel-catalog')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'admin.tab.photos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'admin.tab.catalog' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'admin.tab.users' })).toBeInTheDocument()
  })
})