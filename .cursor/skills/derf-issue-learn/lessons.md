# Accepted lessons

- 2026-12-19, issue 40: If the fork `main` is behind the upstream `main`, create the issue branch from the upstream `main` so the pull request contains only this issue.
- 2026-12-19, issues 1, 6, and 15: When upstream `main` already satisfies the issue, still branch from current upstream `main`, add a focused regression test if one is missing, and open a pull request whose body starts with `Fixes #<number>` so the issue can close.
- 2026-12-19, issue 25: When the public site uses `/media` for the gallery and `/media/<file>` for uploads, ship nginx `location = /media` before any `^~ /media/` alias, and keep Next.js rewrites on `:path+` only.
- 2026-12-19, issue 29: When localizing photo album names, keep English `album_title` for grouping and apply per-url display titles only for `featured_only` list calls.
- 2026-12-19, issue 42: When Band.link has no iframe endpoint, store a working streaming embed URL (for example Spotify) in `playback_url` rather than iframe-wrapping the smart link page.
- 2026-12-19, issue 43: When the UI classifies an archived author on the thread list, derive member or guest from the opening post's `author_id` and `vk_user_id`, not from `Thread.created_by_id`.
- 2026-12-19, issue 28: When renaming a seeded photo album, update the seed title, `PHOTO_ALBUM_TRANSLATIONS`, and `LEGACY_PHOTO_ALBUM_TITLE_TO_KEY` together so reseed still writes `album_key` and per-language rows.
- 2026-12-19, issue 18: When a catalogue seed helper fills a missing locale from another language, remove that fallback and store only the requested language text.
- 2026-12-19, issue 32: When reseed matches concerts by `source_url`, allow it only for URLs that appear exactly once in the seed list, not only once in the database at match time.
- 2026-12-23, unified catalogue CRUD (PR #252): When two concerts share one `source_url` on different days, match by URL plus calendar day; when one row exists and the seed title matches, update that row (moved date reseed). Audit must grep duplicate URLs in `events.json` when touching `upsert_event`.
- 2026-12-19, issue 78: When a public catalogue page must be crawlable without JavaScript, load its API data in `getStaticProps` or `getServerSideProps` and initialise client state from those props instead of showing loading placeholders on the server render.
- 2026-12-19, issue 81: Social preview components used during static generation must not call `useRouter`; resolve locale and canonical path in the page shell or pass them as props.
- 2026-12-19, issue 87: Before opening the pull request, fetch upstream `main` again and rebase the issue branch if `main` has moved.
- 2026-12-20, issues 89, 93, 94, 95, 96, 97, 98, and 99: When an issue's expected result is only an off-site platform action and no repository change can satisfy it, do not open a pull request; end with NO_PULL_REQUEST and write the inbox note.
- 2026-12-20, issue 73: When a page groups catalogue rows by language, define that language in the component from the active locale before running frontend coverage.
- 2026-12-20, issue 40 (regression): The ticket runner must run `deploy/derfband.sh` from `origin/main`, not from a stale file on an agent branch, or production again stops Next.js for the whole frontend build and nginx serves the coming-soon stub.
- 2026-12-23, promo VK dec 2026: Before queueing a VK scheduled post, read `brand/promo/december-2026-reminders.md` for publish date versus concert date (UMF concert **30.12**; first UMF post **28.12 12:00** «через два дня» after Garage day; **26.12** only Garage T−1 «завтра» — never «через три дня» on 26.12), run only a fresh compose (`vkDismissComposer`), and abort unless `label-match=true` and exactly one photo in the composer.
