import fs from 'fs'
import path from 'path'

import i18next from 'i18next'

import { SITE_LOCALES } from '../lib/locale'

const dictionaries = Object.fromEntries(
  SITE_LOCALES.map((locale) => [
    locale,
    JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
    ),
  ]),
)

async function translateReplyCount(locale, count) {
  const translator = i18next.createInstance()
  await translator.init({
    lng: locale,
    resources: { [locale]: { common: dictionaries[locale] } },
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  })
  return translator.t('forum.replyCount', { count })
}

describe('forum reply count plurals', () => {
  it.each([
    [0, '0 ответов'],
    [1, '1 ответ'],
    [2, '2 ответа'],
    [4, '4 ответа'],
    [5, '5 ответов'],
    [7, '7 ответов'],
    [11, '11 ответов'],
    [14, '14 ответов'],
    [21, '21 ответ'],
    [22, '22 ответа'],
    [25, '25 ответов'],
    [1.5, '1.5 ответа'],
  ])('uses the Russian form for %i replies', async (count, expected) => {
    await expect(translateReplyCount('ru', count)).resolves.toBe(expected)
  })

  it.each([
    ['en-GB', 1, '1 reply'],
    ['en-GB', 2, '2 replies'],
    ['de', 1, '1 Antwort'],
    ['de', 2, '2 Antworten'],
    ['fr', 0, '0 réponse'],
    ['fr', 1, '1 réponse'],
    ['fr', 2, '2 réponses'],
  ])('uses the %s form for %i replies', async (locale, count, expected) => {
    await expect(translateReplyCount(locale, count)).resolves.toBe(expected)
  })
})
