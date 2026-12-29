# Честный self-critique (derf-issue-audit)

Читать при промахе Round 1 **и** перед записью финального Double-CLEAN. Не на каждый resume.

Если раунд пропустил обязательный id — дописать [issue-audit-angles.md](issue-audit-angles.md) / [issue-audit-gates.md](issue-audit-gates.md), затем повторить раунд.

## Корпус уроков (всегда)

- [ ] Прочитан `.cursor/skills/derf-issue-learn/lessons.md` в этом раунде.
- [ ] В вердикте есть строка на каждый **принятый** lesson, релевантный диффу (file:line или N/A поверхность).
- [ ] Память чата **не** заменяет чтение lessons.md.

## Классика (если поверхность в диффе)

- [ ] **H1 / H10 / H15:** DRY, переиспользование, SOLID — sustained с file:line или COVERAGE_GAP.
- [ ] **H12:** компактность там, где соседний `backend/app` пишет однострочные вызовы; docstring Args/Returns не вырезаны.
- [ ] **H13:** публичный контракт upsert/bootstrap согласован; «Возвращает» не пустое.
- [ ] **H14:** delete & re-prove на **копии** в `/tmp` для новых helper/веток; лишнее без теста → sustained.
- [ ] **H5/I6:** новые публичные callable с docstring (Google: Args/Returns/Raises где уместно).
- [ ] **G4:** тесты бьют в HTTP JSON, не в private `_sync_*` без публичного эффекта.
- [ ] **G8:** mutation list — непойманные мутации перечислены или 0.
- [ ] **G9:** таблица новых тестов; нет дубля покрытия без parametrize.
- [ ] **G10:** критичные ветки (auth, upsert_event source_url, import) покрыты или COVERAGE_GAP с именем ветки.

## Поведение и границы

- [ ] **M1:** поведение vs `git show upstream/main:<file>` — дифференциальная сверка на сценариях из tests.
- [ ] **N1:** grep по всему `backend/app` на изменённые символы.
- [ ] **O1:** каждый файл в diff обоснован (не косметика чужого файла).
- [ ] **DS1–DS7:** при full-repo или cross-root — sustained/fix/doc/`Out`; сверка с `docs/REPO_LAYOUT.md`.
- [ ] **P1:** cold read `catalog-admin-api.md` — можно ли оперировать API без открытия service.py.
- [ ] **Q1:** issue/PR обещание ⊆ diff; follow-up явно Out.

## Anti-patterns вердикта (Thin CLEAN)

- [ ] Нет голого «чисто» без id / file:line / N/A причины.
- [ ] G8/G9/H14 отмечены явно, не «учтено в pytest».
- [ ] Не остановка на «MAX раундов» вместо Double-CLEAN.