# Agent skills map (derf-site)

Canonical skills live under `.cursor/skills/`. Playbooks and calendars sit next to domain data in `brand/`.

| Skill | When to use |
| --- | --- |
| `derf-issue-worker` | One GitHub issue → PR (code) |
| `derf-platform-worker` | Off-site platform tickets (#89–102, 108, 197…) → inbox, no empty PR |
| `derf-issue-audit` | Adversarial review before merge |
| `derf-project-pipeline` | After AUDIT_PASS: merge, deploy, close |
| `derf-issue-learn` | Inbox note after a run |
| `derf-issue-learn-fold` | Periodic: inbox → lessons → skill patches |
| `derf-short-publish` | Daily concert Shorts (one anchor per wave) |
| `derf-promo-vk` | Concert promo: VK wall, schedule, DMs — not daily shorts |
| `derf-youtube-channel-ops` | Channel art, long-form archive, Studio — not daily Shorts |
| `derf-seo-identity` | SEO + external catalogues (MusicBrainz, Discogs; not Wikidata recovery) |
| `derf-catalog-seed` | `backend/catalog/*.json`, reseed, events |
| `derf-static-prerender` | Static export + prerender snapshots for crawlers |
| `derf-deploy-prod` | Production deploy triage and verify |
| `derf-secrets-oauth` | One-time OAuth / token setup for upload platforms |
| `derf-forum-vk-import` | Optional: VK discussions → forum migration |
| `derf-ticket-watch` | launchd runner queue (not a user handoff) |

Shared gates: owner **«согласовано»** on Russian text that goes public; background Safari / `vk-bg-*` only; secrets in `~/.config/derf/`, never in git.