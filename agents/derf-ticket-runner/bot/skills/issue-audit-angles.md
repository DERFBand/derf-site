# Углы адверсариального аудита (DERFBand / derf-site)

Каталог перенесён с полнотой **A–L** из корпоративного adversarial-review (прокурор → адвокат → судья по паре на угол), но **без CRM/Django/Mattermost/Jira**: техники переписаны под FastAPI, SQLModel, Next.js Pages Router и GitHub CI этого репозитория.

Каждый угол в раунде: **Prosecutor** (что сломано, file:line) → **Advocate** (почему нет) → **Judge** (sustained | overruled | needs-fix). Оркестратор проверяет каждое обвинение в коде сам; вывод субагента без проверки — гипотеза.

В каждом **полном** проходе пройти **все** строки таблицы. Нерелевантная поверхность — одна строка `N/A` + причина, не пропуск без записи.

Перед раундом читать `.cursor/skills/derf-issue-learn/lessons.md`. «Зелёный pytest» **не** заменяет этот каталог.

## Планируемая полнота (hard)

Искать во **всём диффе**:

- корректность данных и контрактов API;
- права (JWT, superuser, websocket token);
- границы issue/PR;
- качество кода Python/JS по соседям в `backend/app` и `frontend/src`;
- тесты, которые наблюдают поведение пользователя/клиента, а не приватные детали;
- производительность на горячем пути (list media/events, seed bootstrap);
- язык: **English** в коде и коммитах; band copy — British English (worker skill);
- **лучшие практики** Python/FastAPI и Next.js (явно: **DRY, SOLID, YAGNI**, соседний код слоя);
- лишний код и лишние тесты (углы **H14–H16**, **G8–G10** — в **каждом** раунде, не один раз);
- **покрытие** изменённых модулей и смысл тестов (mutation + избыточность), не только `--cov` в CI;
- отклонения от `.github/workflows/ci.yml` и существующих тестов;
- **логичность распределения по модулям и структуры директорий** (группа **DS**): канонические корни, дубликаты importable-пакетов, утечки слоя `backend/app` ↔ `tools/`.

Карта корней: `docs/REPO_LAYOUT.md`. Дополнительные углы по поверхности: oauth (VK/TikTok), analytics, forum archive, media upload, catalog JSON parity.

## Давление покрытия (каждый раунд)

Не «набить строки», а закрыть классы дефектов или явно пометить `COVERAGE_GAP`.

| Класс | Закрыт если |
| --- | --- |
| Q-DRY / SOLID / YAGNI | ≥4 существенных finding с file:line **или** `COVERAGE_GAP` с перечнем просмотренных H1,H10,H14–H16 |
| Q-CONV | ≥2 отклонения от соседа в `backend/app` / `frontend/src` **или** `COVERAGE_GAP` |
| Q-TEST | Углы G4,G6,G8,G9 пройдены; mutation на изменённых функциях **или** `COVERAGE_GAP` с перечнем |
| Q-OTHER | ≥2 прочих substantial **или** `COVERAGE_GAP` |

**Self-hunt** (оркестратор, каждый раунд): дубли, длина функций, лишние ветки, двойные тесты, слабые имена, magic numbers — ≥6 file:line **или** `COVERAGE_GAP`.

## Раскрытие углов по раундам (Active = все prior ∪ NEW)

| Round | NEW unlocks |
| --- | --- |
| 1 | A, B, C, E, G, M, N, Q; **+ DS** при full-repo sweep или если diff затрагивает ≥2 корневых дерева |
| 2 | + D (D7–D9 если UI), H (H14–H18), **Y**, **PP**, **XL**, G8–G10, E7–E12 если API |
| 3 | + I, J, O, **DS** (если не открыт в R1) |
| 4 | + K, deep H2/H5, P |
| 5 | + L, F, R |
| any | + **S–W** по путям в diff (см. gates) |

H5, H12, H13, **H14–H18** на раунде 2. **Y, PP, XL** каждый раунд с product code. **XL — только `./scripts/derf-audit/lint-all.sh`**, не ручные disable. **G8–G10** с раунда 2 и **повторяются в каждом** последующем раунде (как fixes добавляют код и тесты). A8, A9, C3, C4, G6, G7, I7 — обязательны с раунда 1. Unlock **не** откладывает перечень функций и I6.

**Double-CLEAN:** два подряд полных прохода с **0 new sustained** после unlock A–L; любой fix сбрасывает счётчик. Остановка на одном нуле — не done.

**Min fix:** исправление sustained — наименьший diff; без рефакторинга «заодно».

---

## A. Корректность и данные

| ID | Угол | Prosecutor ищет | Advocate доказывает |
| --- | --- | --- | --- |
| A1 | Инварианты каталога | Сломаны счётчики/поля, которые проверяют `test_seeded_content_api.py` или `golden_fingerprint.json`; публичный список не совпадает с JSON bootstrap | Те же инварианты, что до PR; pytest + parity |
| A2 | Атомарность записи | Пакет upsert без транзакции: часть строк записана, часть нет при ошибке посередине bootstrap | `commit` только после согласованного блока; тест отката или один session scope |
| A3 | Целостность id | UPDATE по фильтру «все концерты дня», а не по id из admin PATCH; удаление не тех translation rows | Выборка по `item_id` / уникальному ключу slug или url |
| A4 | Контракт API write | Admin POST принимает поля, которые публичный GET never exposes, без документации; PATCH затирает `is_cancelled` на bootstrap | Схемы `catalog_admin/schemas.py`; bootstrap не сбрасывает cancel без `event_id` |
| A5 | Связи и переводы | Потеря `EventTranslation` / `MediaItemTranslation` при upsert; orphaned rows | `_apply_event_translations`, album sync; тест на ru+en |
| A6 | Парные поля | Дата/venue в `Event` и translations расходятся без правила | Один источник в admin write; bootstrap из JSON |
| A7 | Агрегат vs поштучно | `apply_catalog_bootstrap` ведёт себя иначе, чем N вызовов admin API на тех же payload | Один service path; `test_catalog_admin_api` + import |
| A8 | Цепочка после смены смысла | Смена `start_at` в JSON, а match key всё ещё по старому дню; reseed test падает | `upsert_event`: same day + title match для одного `source_url`; тест Wolfram |
| A9 | Два шага записи | Bootstrap: delete archive press, then insert — остаются дубликаты press/media | Тесты press count; bootstrap cleanup блоки |
| A10 | Соседняя ветка молчит | Один концерт с дублем `source_url` сливается; другой день теряется | Два heavymusic в `events.json` → 20 events |
| A11 | Память после внешнего вызова | N/A для чистого CRUD без HTTP в upsert | — |
| A12 | Долгие операции | Полный import на каждый startup без предупреждения в README | Документировано; superuser import явный |

*Нет formset — A4/A9 часто слабее; A1/A7/A8/A10 обязательны для catalog work.*

---

## B. Безопасность и права

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| B1 | Просмотр vs изменение | Write route без `get_current_superuser` / `get_current_user` | Grep `catalog_admin.py`, `media.py`, `events.py` |
| B2 | Матрица мутаций | Member JWT может import catalog или upload media | 401/403 в `test_seeded_content_api` / `test_auth_forum_chat_api` |
| B3 | Секреты | `.env`, keys, tokens в diff | Нет в коммите |
| B4 | Порядок проверок | Superuser check после тяжёлой работы | Depends до handler body |
| B5 | Lock ⊇ read set | N/A без `select_for_update` | — |
| B6 | Право страницы vs URL | Admin API открыт без prefix `/admin`; путаница с публичными routes | Router prefix `/api/v1/admin` |

---

## C. Границы плана

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| C1 | Утечка scope | Short-clips, unrelated frontend в PR каталога | Diff только catalog + skill |
| C2 | Hold | Ослаблено явное ограничение issue | Цитата issue + код |
| C3 | Соответствие задаче | PR обещает universal CRUD, а seed всё ещё дублирует логику в crud | `seed_default_content` → bootstrap |
| C4 | Ограничивающие фразы | «Публичные GET не меняем» — но schema поля удалены | Diff только делегирование |
| C5 | Follow-up не в PR | Нет UI admin — не defect, если в test plan PR | Явно в body PR |

---

## D. Клиент (Next.js / static)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| D1 | Инициализация | Hydration mismatch на страницах с catalog | N/A если backend-only PR |
| D2 | Зависимости | Сломан `npm run build` на main | CI frontend job |
| D3 | Порядок загрузки | N/A без change в `_app` / chunks | — |
| D4 | Cache bust | Статика без версии после смены asset | `?v=` практика сайта |
| D5 | Инструменты | Playwright вместо Cursor Browser без запроса | pytest + CI |
| D6 | XSS | `dangerouslySetInnerHTML` с пользовательским контентом | Grep frontend diff |

| D7 | Скачущая вёрстка | CLS после hydration | Скрины 375/1280 |
| D8 | Визуальный брак | Сетка, иерархия | file:line |
| D9 | Блоки «пляшут» | Высота карточек | Скрины |

*Нет JS/CSS в diff → D1,D3,D6–D9 = N/A одной строкой.*

---

## E. FastAPI / handlers / schemas

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| E1 | Статус-коды | DELETE без 204; 200 на ошибке | `catalog_admin.py` |
| E2 | Query params | Потеря `lang` на list после рефактора | `test_seeded_content_api` parametrized |
| E3 | Дубли route | `import` перехвачен как `{resource}` | Order routes: `resources`, `import` before `{resource}` |
| E4 | Pydantic vs dict | `admin_create` dict без валидации → 500 | `parse_admin_write` + 422 |
| E5 | Response model | Утечка внутренних полей SQLModel | Admin dict helpers |
| E6 | POST idempotency | Повторный POST song даёт дубль slug | Unique constraint + upsert |
| E7 | REST ресурсы | Глаголы в URL | Соседи `api/v1` |
| E8 | HTTP semantics | GET мутирует | RFC 9110 |
| E9 | Errors | Stack в detail | Единый shape |
| E10 | Lists | Unbounded list | limit |
| E11 | Docs vs code | OpenAPI расходится | Diff docs |
| E12 | Breaking JSON | Публичное поле переименовано | Additive |

---

## F. UX (если UI в scope)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| F1 | Видимость действий | Кнопки tickets/source пропали на show page | N/A backend-only |
| F2 | Заглушки | Placeholder media снова в API | bootstrap removes placeholder |
| F3 | Сохранение | N/A | — |
| F4 | Геометрия | N/A без CSS diff | — |

---

## G. Тесты

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| G1 | Матрица issue | Нет теста на admin roundtrip | `test_catalog_admin_api.py` |
| G2 | Регресс соседей | Сломан chat/auth/media | Full pytest |
| G3 | Контракт static | N/A без JS | — |
| G4 | Наблюдаемый контракт | Assert на private `_foo`; не бьёт в `/api/v1/events` JSON | Client GET fields |
| G5 | Юнит vs интеграция | Вся логика только через E2E без unit на `upsert_event` | Service tests via API Client |
| G6 | Ветка и БД | Тест помечен unit, но требует session DB без fixture | `conftest` session client |
| G7 | Группировка | Разрозненные `test_*` без файла рядом с модулем | `test_catalog_admin_api.py` |
| G8 | Mutation / сила теста | Читать тесты **не** доказывает контракт. Сломать код **намеренно** (копия в `/tmp`): инвертировать условие в `upsert_event`, убрать `get_current_superuser`, вернуть старую логику `source_url` — перечислить мутации, которые **ни один** тест не ловит | Каждая мутация ловится named test; список «непойманных» пуст или → sustained + тест |
| G9 | Избыток тестов, то же покрытие | Два теста с одинаковым покрытием строк в diff; сценарий можно свернуть в `parametrize`; setup на 40 строк ради одного assert | `pytest --cov=app --cov-branch --cov-context=test` по **новым** тестам; таблица test × строки × ветки; после сокращения line/branch coverage изменённых файлов и набор убитых мутантов (G8) **не хуже**. Pre-existing тесты не режем; e2e UI-правило не режем |
| G10 | Дыры покрытия | Новые ветки в `catalog_admin/service.py` без линии в `coverage.xml` / отчёте term-missing по затронутым файлам | `--cov=app` в `pytest.ini`; sustained, если критичная ветка (auth, upsert) без теста и без `COVERAGE_GAP` |

---

## H. Качество кода

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| H1 | DRY / YAGNI | Дубль seed логики в crud и service; три копии одной ветки вместо одной функции; константы размножены | Thin crud wrapper; общий helper короче копий |
| H2 | Производительность | N+1 translations; bootstrap 528 sequential sessions | `selectinload`; accept bootstrap cost with note |
| H3 | Сигнатуры | `**kwargs` без схемы на публичном API | Pydantic models |
| H4 | Доступ к полям | dict churn вместо schemas | `MediaAdminWrite` |
| H5 | Имена | `admin_create` vs `upsert_*` путаница; мёртвый код | Соседи в `catalog_admin/` |
| H6 | Инструменты | ruff/mypy не запускались | CI pytest coverage |
| H7 | Ветка | `__pycache__` в коммите | Чистый commit |
| H8 | Framework-way | Raw SQL вместо SQLModel в новом коде | SQLModel exec |
| H9 | Hot path honesty | «Ок для 20 events» без замера | Hold с цифрой или тест count |
| H10 | Переиспользование | Копия `_sync_photo_album_translations` логики | Вызов из crud |
| H11 | Раскладка | `catalog_admin` размазан в `api/v1` без service | Пакет `app/catalog_admin/` |
| H12 | Компактность | 450-line service без разбиения — acceptable if cohesive | Один домен catalogue |
| H13 | Изящность | Bootstrap и API расходятся в album titles | Album sync after key |
| H14 | Избыток кода (delete & re-prove) | В **копии** файла в `/tmp` по очереди убрать: лишний параметр, ветку, helper, проверку, комментарий. Если `pytest` зелёный — sustained (лишнее **или** ветка не покрыта — указать вход) | Каждый элемент нужен для теста или публичного контракта |
| H15 | SOLID | **S:** `service.py` смешивает routing dict + upsert + list getters без границы. **O:** ветка `if resource ==` на каждый новый тип вместо таблицы dispatch. **L:** admin dict shape ломает ожидания caller. **I:** fat handler с SQL. **D:** high-level bootstrap зависит от деталей MediaItem | Одно изменение за раз; или явный `COVERAGE_GAP` «достаточно для каталога v1» |
| H16 | Лучшие практики слоя | **Импорт внутри функции — sustained** | Module-level imports |
| H17 | Изящество | Можно проще без смены контракта | Прямее структура |
| H18 | Минимум кода | Тот же behaviour короче | Не путать с H14 |

Углы **H14, H17, H18, G9, XL1** обязательны в **каждом** полном раунде (не только раунд 2), начиная с unlock H/G depth.

---

## I. Язык и документация (English in code)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| I1 | Ясный English | Telegram comments in new Python | Complete sentences when comment needed |
| I2 | Issue refs | `Fixes #` only in PR body | Not in code noise |
| I3 | Аббревиатуры | CRUD без расшифровки в doc | `catalog-admin-api.md` |
| I4 | Вода | Docstring repeats function name only | Google style Args/Returns |
| I5 | UI strings | N/A backend-only | — |
| I6 | Docstring честность | Public callable без Args/Returns | `service.py` upserts |
| I7 | Согласованность терминов | «seed» vs «bootstrap» mixed | README + skill |

---

## J. Наблюдаемость и a11y

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| J1 | a11y | N/A backend | — |
| J2 | Ошибки API | 500 вместо 404 unknown resource | `_check_resource` |
| J3 | Сообщение клиенту | `detail` неинформативен | FastAPI HTTPException text |

---

## K. Git / поставка

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| K1 | Коммиты | Один логический commit или явная пара | PR #252 history |
| K2 | Мусор в индексе | coverage.xml, .coverage в PR | Исключить |
| K3 | Force push | force на main | Запрещено user rules |
| K4 | Документация ADR | Нет ADR для catalog admin | `catalog-admin-api.md` достаточно |

---

## L. Враждебные и граничные сценарии

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| L1 | Враждебный API | `resource=../../etc`; huge JSON body | Whitelist resources; Pydantic limits |
| L2 | Гонка | Два parallel import | Last write wins — document |
| L3 | Пустой каталог | import на пустую БД | seed tests |
| L4 | Порядок и tie-break | Events order unstable без `order_by` | `list_events` order_by start_at |

---

## M. Эквивалентность поведения (из X5 A8 / agv-audit-change)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| M1 | Дифф vs base | Для изменённых путей выпиши старую логику `git show upstream/main:<path>` и построй **таблицу сценариев** (reseed, import, member vs admin). Класс входов, который таблица не покрывает — finding | Таблица + тест на каждый ряд |
| M2 | Регресс публичного API | GET `/events`, `/media/list` изменили shape или count без issue | Full seeded tests |

---

## N. Blast radius

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| N1 | Callers | `rg seed_default_content|apply_catalog_bootstrap|upsert_event` по всему репо; второй путь обхода admin | Все callers на bootstrap |
| N2 | Дублирующие правила | Старая логика match в crud не удалена | crud thinned |

---

## O. Файлы диффа

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| O1 | Каждый файл на месте | Новый файл можно влить в соседа без потери качества | `catalog_admin/` package оправдан |
| O2 | Косметика | Правка unrelated `__pycache__` / форматирование чужих модулей | Только product paths |

---

## DS. Модули и структура директорий

Проверять по `docs/REPO_LAYOUT.md` и соседним README. Finding = новый разработчик или CI кладёт код не туда, дублирует пакет, или смешивает runtime сайта с ops-скриптами.

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| DS1 | Канонические корни | Исходник продукта вне `backend/app`, `frontend/src`, `tools/<tool>/`, `brand/<domain>/`, `scripts/`, `deploy/`, `docs/` без записи в REPO_LAYOUT | Файл в таблице корней или явный ops-only артефакт |
| DS2 | Дубликат importable-пакета | Два дерева с одним top-level именем (`short_clips`) без документированного разделения selection / render / publish | REPO_LAYOUT + README каждого дерева |
| DS3 | Утечка слоя | `backend/app` импортирует `tools/` / promo scripts; Next.js тянет ops | API только DB + `MEDIA_ROOT` |
| DS4 | Имя пакета vs путь | `tools/short_clips` (publish) и `tools/short-clips/short_clips` (render) путаются в `sys.path` | REPO_LAYOUT; тесты на canonical cwd |
| DS5 | Данные рядом с кодом | Живые ledger/schedule в git вместо `SHORT_CLIPS_ROOT` | Documented ops data + skills |
| DS6 | Тестовая зеркальность | Selection без `backend/tests/`; render без `tools/short-clips/tests/` | Оба набора есть |
| DS7 | Документация cold-read | README корня не согласован с путями shorts/catalog | `README.md` + REPO_LAYOUT |

**Связь с O/P:** O1 — файл в PR; DS — вся раскладка (full-repo или cross-root diff).

---

## P. Cold reader

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| P1 | Документация | Новый maintainer не может выполнить import + один PATCH по docs | `catalog-admin-api.md` полон |
| P2 | Модульная граница | Непонятно, где bootstrap vs API write | README catalog + module docstrings |

---

## Q. Верность issue / PR

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| Q1 | Обещание ⊆ diff | PR обещает universal CRUD, но resource без delete test | Каждая операция с smoke или pytest |
| Q2 | Числа и счётчики | «20 events» в тексте не совпадает с JSON | import test + golden |

---

## R. Семантика библиотек (выполнить, не рассуждать)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| R1 | Pydantic v2 | `parse_admin_write` молча глотает лишние ключи или падает 500 | 422 + test |
| R2 | SQLModel session | `expire_on_commit` / refresh ломает translations после upsert | seeded lang tests |

---

---

## Y. Именование (каждый раунд с code)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| Y1 | Модули | `utils.py` с доменом | Как соседи |
| Y2 | Функции | `process`, `handle` | Verb phrase |
| Y3 | Поля API | `data`, `tmp` | Полные имена |
| Y4 | Тесты | `test_1` | Сценарий в имени |
| Y5 | Константы | Magic strings | Named const |

---

## PP. Производительность

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| PP1 | SQL | N+1 | batch/join |
| PP2 | Algo | O(n²) лишнее | hash/linear |
| PP3 | React | Лишний re-render | memo/key |
| PP4 | Bundle | Тяжёлый import | dynamic |

---

## XL. Линтеры (`scripts/derf-audit/`)

| ID | Угол | Prosecutor | Advocate |
| --- | --- | --- | --- |
| XL1 | Подавления | noqa, eslint-disable, type: ignore в diff | `check-suppressions.sh` |
| XL2 | Ruff | failures | `lint-all.sh` |
| XL3 | Mypy strict | errors | pyproject |
| XL4 | **Pylint** enable=all | score < 9.0 | touched paths |
| XL5 | **ESLint** | errors on changed `src/` | `lint-frontend-changed.sh` |
| XL6 | Biome + bandit | check/security | biome.json |

---

## S–W. Условные

При diff в `deploy/`, shorts, forum, SEO, promo — группы S–W в [issue-audit-gates.md](issue-audit-gates.md).

---

См. также [issue-audit-gates.md](issue-audit-gates.md), [issue-audit-self-critique.md](issue-audit-self-critique.md), `scripts/derf-audit/README.md`.

Дефект качества вне строки таблицы всё равно **In-scope** (обычно H/G/B). Плоский чеклист прошлых тикетов не отменяет каталог.