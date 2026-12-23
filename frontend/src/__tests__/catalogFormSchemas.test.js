import { CATALOG_FIELD_SCHEMAS } from '../lib/catalogFormSchemas'
import { validateCatalogForm } from '../components/admin/CatalogFormEditor'
import { newCatalogItemTemplate } from '../lib/catalogAdminApi'

const RESOURCES = ['events', 'songs', 'releases', 'press', 'media', 'site-links', 'site-settings']

describe('catalog form schemas', () => {
  it('defines fields for every catalogue resource', () => {
    RESOURCES.forEach((resource) => {
      const fields = CATALOG_FIELD_SCHEMAS[resource]
      expect(fields?.length).toBeGreaterThan(0)
      expect(fields.some((field) => field.required)).toBe(true)
    })
  })

  it('validates required fields on empty events form', () => {
    expect(validateCatalogForm('events', {})).toEqual(expect.arrayContaining(['title', 'start_at']))
  })

  it('accepts a fresh template for each resource', () => {
    RESOURCES.forEach((resource) => {
      const template = newCatalogItemTemplate(resource)
      expect(validateCatalogForm(resource, template)).toEqual([])
    })
  })
})