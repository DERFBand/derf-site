# Site gallery sync — «Свежесть Фест» 2026-12-19

Цель: после переименования роликов на VK отразить те же заголовки в публичной галерее derfband.com (`/media`, API `GET /api/v1/media/list`). Страница концерта: `/ru/shows/13` (отдельно — ссылка на плейлист VK в `Event.source_url`, см. Lane E3 в `EXECUTION-PLAN.md`).

Канон заголовка (как на VK):

`D.E.R.F. - {песня} (СПб, «Свежесть Фест», Fish Fabrique, 2026-12-19)`

---

## Как видео попадают в галерею сегодня

| Слой | Файл / endpoint | Поведение |
|------|-----------------|-----------|
| Канон строк галереи | `backend/catalog/media.json` | Список dict: фото + видео. Для VK `url` = watch URL, превью — локальный JPEG под `frontend/public`. Сид читает JSON через `app/catalog_loader.py`. |
| Сид в БД | `backend/app/crud.py` → `seed_default_content()` | Upsert по **`url`**: создать `MediaItem` или обновить поля из seed. Ключи `captions` / `titles` в БД не пишутся — только в `MEDIA_CAPTIONS` / `MEDIA_TITLES` в `crud.py`. |
| Старт API | `backend/app/main.py` (`startup`) | Каждый запуск вызывает `seed_default_content()`. |
| Ручной ресид | `POST /api/v1/events/bulk-add` (admin) | Тот же `seed_default_content()` (не только events). |
| CLI | `backend/seed_default_data.py` | То же для CI/локально. |
| Публичный API | `GET /api/v1/media/list` → `list_media()` | Локализация заголовков видео: `localized_media_title()` + `translated_video_title()` (`backend/app/media_video_titles.py`). `album_title` = **сырой** `item.title` из БД. |
| Админка | `frontend/src/pages/admin.js` + `POST /api/v1/media/upload` | Только **фото** (upload на диск). Видео через админку **не** заводятся. |

Модель: `backend/app/models.py` → `MediaItem` (`media_type`, `source`, `source_id`, `url`, `thumbnail_url`, `title`, `alt_text`, `caption`, `album_key`, `lang`, `is_featured`, `uploaded_at`).

---

## Обязательные поля для VK-видео в `MEDIA_SEED`

| Поле | Значение |
|------|----------|
| `media_type` | `"video"` |
| `source` | `"vk"` |
| `source_id` | числовой id ролика VK (например `456239192`) |
| `url` | `https://vkvideo.ru/video-211531138_{source_id}` (`VK_VIDEO_OWNER_ID` = `211531138` в `crud.py`) |
| `thumbnail_url` | `/assets/gallery/videos/vk-{source_id}.jpg` — файл **обязан** лежать в `frontend/public/...` |
| `title` | Канон VK (см. выше) |
| `alt_text` | Как `title` |
| `caption` | Длительность `M:SS` (как у остальных live-клипов; попадает в `SONG_VIDEO_DURATIONS` для песен с превью) |
| `lang` | `None` |
| `is_featured` | `False` (политика: не выводить Свежесть в featured на главной — `EXECUTION-PLAN` E4) |

Опционально: `captions` / `titles` — только для фото с мультиязычными альбомами; для видео Свежести **не нужны**, если канон уже на русском и совпадает с VK.

Локализация: в заголовке есть `СПб` и дата `2026-12-19` — сортировка на `/media` подхватит дату из title (`mediaOrder.js` → `dateInText`). Фраза `СПб` **не** переводится в de/fr (в `VIDEO_TITLE_PHRASES` есть только латинское `SPB`); для нерусских каталогов заголовок останется как в seed — это согласовано с практикой фестивальных имён.

---

## Рекомендуемый путь (минимальный diff)

**После Lane B1 (финальные title на VK):**

1. Заполнить `brand/promo/svezhest-2026/setlist.manifest.yaml` (`song`, `vk_url`, длительности).
2. Для каждой строки добавить объект в конец массива VK-видео в `backend/catalog/media.json` (рядом с UMF 2026-11-15 / Strast — тот же шаблон полей).
3. Положить превью: `frontend/public/assets/gallery/videos/vk-{source_id}.jpg` (кадр из локального MP4 через ffmpeg или экспорт превью из VK; **не** hotlink на CDN VK).
4. Прогнать тесты; обновить счётчики в `backend/tests/test_seeded_content_api.py`:
   - `len(vk_videos) == 72` → `72 + N`
   - `len(videos) == 85` → `85 + N`
5. Деплой: ресид произойдёт на startup; при необходимости на проде — `POST /api/v1/events/bulk-add` под admin.

**Не рекомендуется:** ручной `POST /media/upload` (локальный файл, без `source_id`, не VK URL). **Не обязательно:** отдельный скрипт, если N ≤ 10 — копипаст из manifest достаточен.

### Плюсы / минусы

| Подход | Плюсы | Минусы |
|--------|--------|--------|
| **`media.json` + ресид** (рекомендуется) | Как весь каталог; CI проверяет файлы превью; повторный seed чинит title после правок VK | Большой JSON; нужны JPEG в git |
| Admin API | Быстро для одного фото | Нет VK video workflow |
| Одноразовый SQL/script в БД | Мимо git | Потеряется при следующем seed (поля перезапишутся из `MEDIA_SEED`) |

---

## Черновик: генерация из manifest (опционально)

Когда manifest заполнен, можно сгенерировать Python-фрагмент:

```python
# paste into backend/catalog/media.json (after inventory)
_SVEZHEST_SUFFIX = "(СПб, «Свежесть Фест», Fish Fabrique, 2026-12-19)"
_SVEZHEST_VIDEOS = [
    # ("Hideout", "456239999", "3:42"),  # TODO: real source_id + duration
]
for song, source_id, duration in _SVEZHEST_VIDEOS:
    title = f"D.E.R.F. - {song} {_SVEZHEST_SUFFIX}"
    print({
        "media_type": "video",
        "source": "vk",
        "source_id": source_id,
        "url": f"https://vkvideo.ru/video-211531138_{source_id}",
        "thumbnail_url": f"/assets/gallery/videos/vk-{source_id}.jpg",
        "title": title,
        "alt_text": title,
        "caption": duration,
        "lang": None,
        "is_featured": False,
    })
```

---

## Placeholder YAML (до инвентаризации VK)

Синхронизировать с порядком в `setlist.manifest.yaml`:

```yaml
# site-gallery-sync placeholders — replace source_id, vk_url, duration
videos:
  - song: Placeholder Song A
    source_id: "000000001"  # TODO
    url: https://vkvideo.ru/video-211531138_000000001
    duration: "0:00"        # TODO from VK or ffprobe
  - song: Placeholder Song B
    source_id: "000000002"
    url: https://vkvideo.ru/video-211531138_000000002
    duration: "0:00"
```

---

## Тесты

| Файл | Что менять |
|------|------------|
| `backend/tests/test_seeded_content_api.py` | `test_media_gallery_lists_public_photos_and_videos_in_both_languages` — счётчики VK/total video; при желании spot-check одного `source_id` и title |
| `backend/tests/test_video_title_localization.py` | Опционально: если появятся латинские маркеры города в title Свежести |

Проверка локально: `cd backend && python seed_default_data.py && pytest tests/test_seeded_content_api.py -k media_gallery`.

---

## Связь с шоу id 13

- Событие уже в `event_seed` внутри `seed_default_content()` («Свежесть Фест», Fish Fabrique, `2026-12-19T19:00:00`), **без** `source_url` на плейлист.
- Галерея **не** фильтруется по `event_id`; связь только через одинаковые title/URL.
- Lane E3: добавить `source_url` на VK-плейлист в `_show(...)` для этого концерта — отдельный маленький diff в `crud.py`, не в `MEDIA_SEED`.