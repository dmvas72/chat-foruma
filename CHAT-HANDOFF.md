# Чат форума — handoff

Отдельный рабочий контур примера для доклада. Живой сайт: https://chat.it72.space/  
Репозиторий: `dmvas72/chat-foruma` (remote `git@github.com-chat-foruma:…`)  
Код: эта папка `www/` (свой git). Презентация — рядом в `../presentation/`.

## Сценарий зала (вариант A)

1. До доклада: Actions → Run workflow → **stub** (яркий HTML/CSS/JS прототип, без сервера).
2. В конце: Run workflow → **staging** (боевой PHP+MySQL). QR тот же: `presentation/config.js` → `siteUrl`.
3. `.env` на сервер кладётся **вручную один раз**. В pipeline `dangerous-clean-slate: false` + exclude `**/.env`, чтобы не затирало.

## Что уже сделано

- Боевой чат V2: ник/PIN/цвет, общий канал, ЛС, AES, API, миграции.
- CI/CD GitHub Actions: check → build → stub | staging | production (FTP).
- Stub приведён к тем же экранам UX, что боевой; яркая лавандово-фиолетовая палитра и у stub, и у `assets/css/app.css`.
- Фикс: API bootstrap в try/catch; `api.js` не падает на HTML вместо JSON.
- На проде раньше не было `.env` → fatal HTML 200 → ошибка `Cannot read properties of null (reading 'user')`. Нужно создать `.env` по `.env.example` (DB_*, APP_KEY).

## Открыто

- Положить `.env` на hosting (если ещё нет).
- Закоммитить/запушить незалитые правки stub+UI+pipeline (если не сделано).
- Прогнать stub, потом staging после появления `.env`.

## Не трогать из этого чата

Презентацию доклада (`../presentation/`) — она ведётся в другом чате.
