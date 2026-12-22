# YouTube — якорный full live («Свежесть Фест», 19.12.2026)

Готово к вставке в YouTube Studio после склейки. Подставить:

- `{VK_PLAYLIST}` — URL плейлиста VK после Lane B (сейчас: https://vkvideo.ru/playlist/-211531138_10)
- `{CHAPTERS}` — блок из `youtube-chapters.txt` (формат `0:00 Название` на строку)

Не публиковать автоматически; только после согласования.

---

## Title

**RU (основной, до ~100 символов):**

```text
D.E.R.F. live — «Свежесть Фест» 19.12.2026 | Fish Fabrique, Санкт-Петербург
```

**EN (альтернатива или вторая строка в описании):**

```text
D.E.R.F. live — Svjezhest Fest, 19 Dec 2026 | Fish Fabrique, St. Petersburg
```

---

## Description (шаблон)

```text
D.E.R.F. — полная live-запись с «Свежесть Фест», день 1.
19 декабря 2026 · Fish Fabrique Craft & Music Bar · Санкт-Петербург.

Full live set — Svjezhest Fest day 1 · St. Petersburg, Russia.

Отдельные песни и плейлист во ВКонтакте:
{VK_PLAYLIST}

Страница концерта на сайте:
https://derfband.com/ru/shows/13
https://derfband.com

Сетлист / chapters:
{CHAPTERS}

<!-- Черновик глав (ffprobe по локальным MP4, 2026-12-22) — подставить в {CHAPTERS} при загрузке:
0:00 Das Licht
3:34 Вампир
7:09 The Flood
12:00 Vollständig
15:58 You
20:39 Memory
24:08 Time of Requital
28:56 Schmerz
-->

Запись с площадки, без студийного сведения — архив выступления.

#DERF #metal #heavymetal #live #концерт #лайв #СПб #СвежестьФест #FishFabrique
```

**Примечание:** строка про отсутствие сведения — честность для зрителя, не «оправдание» звука зала. При желании можно сократить до одного предложения или убрать после согласования.

---

## Плейлист на канале (название)

```text
Live — «Свежесть Фест» 2026-12-19
```

В плейлисте — **один** ролик (full live).

---

## Community post (черновик, короткий)

```text
Полная запись с «Свежесть Фест» (19.12.2026, Fish Fabrique) — на канале одним роликом с главами по песням.

Отдельные треки и плейлист во ВКонтакте: {VK_PLAYLIST}
Концерт на сайте: https://derfband.com/ru/shows/13
```

---

## Tags (одна строка для поля Tags в Studio)

Скопировать целиком (без `#`; в Studio теги без решётки):

```text
D.E.R.F., DERF, heavy metal, metal, live, концерт, лайв, Санкт-Петербург, St Petersburg, Свежесть Фест, Svjezhest Fest, Fish Fabrique, 2026
```

**Не использовать:** `#D_ER_F`, `#D_E_R_F` как хештеги в описании (handle канала — в тексте/ссылке, не в решётке).

---

## Главы — пример формата `{CHAPTERS}`

После `build_concat.py` заменить на фактические таймкоды:

```text
0:00 Intro / audience
3:42 Schmerz
8:15 …
```

Имена песен — как в сете, кириллица/латиница как на сайте и в VK title.