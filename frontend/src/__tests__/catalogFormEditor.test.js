import { fireEvent, render, screen } from '@testing-library/react'

import CatalogFormEditor from '../components/admin/CatalogFormEditor'
import { newCatalogItemTemplate } from '../lib/catalogAdminApi'

jest.mock('next-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
  }),
}))

describe('CatalogFormEditor', () => {
  it('renders typed inputs for an event', () => {
    render(
      <CatalogFormEditor
        resource="events"
        value={newCatalogItemTemplate('events')}
        onChange={() => {}}
      />,
    )
    expect(screen.getByDisplayValue('2099-12-31T20:00')).toBeInTheDocument()
    expect(screen.getByText('admin.catalogField.translations')).toBeInTheDocument()
    expect(screen.getAllByRole('textbox').length).toBeGreaterThan(5)
  })

  it('updates song title through onChange', () => {
    const onChange = jest.fn()
    render(
      <CatalogFormEditor resource="songs" value={newCatalogItemTemplate('songs')} onChange={onChange} />,
    )
    const titleInput = screen.getByDisplayValue('New song')
    fireEvent.change(titleInput, { target: { value: 'Updated title' } })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ title: 'Updated title' }))
  })
})