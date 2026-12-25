# VK и агент: почему «не работает» и что делать

Срез: **22.12.2026**. Скилл: `.cursor/skills/derf-promo-vk/SKILL.md`.

## Три разные сущности (их путают)

| Что | Где | Что умеет |
|-----|-----|-----------|
| **Сессия Safari** (вы залогинены как пользователь) | Cookies в браузере | Всё, что видите глазами: ЛС, посты, предложка |
| **`VK_UPLOAD_TOKEN`** | `~/.config/derf/upload-short.env` | User token для клипов; **не** community group key для `shortVideo.*` |
| **`VK_ACCESS_TOKEN` для MCP** | `~/.config/vk-mcp-server/.env` | Ключ сообщества derfmusic (стена, stories, входящие ЛС паблика) |

Вход в Safari **не подставляется** в MCP автоматически.

## Фоновая автоматизация

- `brand/promo/scripts/safari-bg-tab.applescript`, `safari-bg-run-js.py`
- Не `activate Safari`, не Computer Use по координатам при чужой сессии.

## MCP

После заполнения `~/.config/vk-mcp-server/.env`: Cursor → Developer: Reload Window.

```bash
set -a && source ~/.config/vk-mcp-server/.env && set +a
npx vk-mcp-server@0.10.0 --check
```

## Практика

| Задача | Как |
|--------|-----|
| Пост / stories от группы | MCP после токена **или** background Safari |
| VK promo calendar | `december-2026-reminders.md`, `VK-PROMO-PLAYBOOK.md` |
| DM invite campaign | `tools/vk_promo`, `vk-dm-invite.py` |

Подробности исторического инцидента 22.12 — git history этого файла.