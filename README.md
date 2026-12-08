# Чат форума (боевая версия V2)

Репозиторий: [github.com/dmvas72/chat-foruma](https://github.com/dmvas72/chat-foruma)

PHP + MySQL. UI в духе Telegram: список чатов, общий «Чат форума», личные сообщения.  
Сообщения в БД хранятся **зашифрованными** (AES-256-GCM, ключ чата обёрнут через `APP_KEY`).  
Приложение с `.env` может расшифровать текст для участников чата (как облако Telegram, не секретные чаты).

## Git и CI/CD (как в докладе, блок 8)

Конвейер в GitHub Actions: [`.github/workflows/pipeline.yml`](.github/workflows/pipeline.yml)

| Этап на слайде | Job в Actions |
|----------------|---------------|
| Изменение | `git push` в `main` |
| Проверка | `1 · Проверка` — синтаксис PHP, нет `.env` в git |
| Сборка | `2 · Сборка` — артефакт + `version.php` |
| Тестовый стенд | `3 · Тестовый стенд` — FTP на staging |
| Рабочий сайт | `4 · Рабочий сайт` — вручную (Actions → Run workflow → production) |

### Секреты репозитория (Settings → Secrets and variables → Actions)

- `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`
- `FTP_STAGING_DIR` — путь на тестовом хостинге
- `FTP_PRODUCTION_DIR` — путь на рабочем

Variables (опционально): `STAGING_URL`, `PRODUCTION_URL` — ссылки для Environments.

`.env` на сервер кладётся **один раз вручную**. Конвейер его не заливает и не стирает (`dangerous-clean-slate: false` + exclude `**/.env`).

### Сценарий в зале — вариант A (заглушка → настоящий чат)

Один QR весь доклад: `https://chat.it72.space/` (см. `presentation/config.js`).

1. **До зала / утром:** Actions → Конвейер выкладки → **Run workflow** → **`stub`**.  
   На сайте HTML/CSS/JS-**прототип** ([`stub/`](stub/)): те же экраны (вход → список → чат), яркий UI как у боевого, но без сервера — сообщения только во вкладке. `.env` не трогается.
2. **В конце доклада (живая выкладка):** Run workflow → **`staging`** (или `git push`).  
   Конвейер заливает боевой чат (PHP + MySQL); зал обновляет страницу — общий чат и личные сообщения.
3. На экране Actions зал видит этапы: проверка → сборка → выкладка.

Перед заметной выкладкой V2 увеличьте строку в [`version.php`](version.php).

## Требования

- PHP 7.4+ (лучше 8.x) с `pdo_mysql`, `openssl`
- MySQL 5.7+ / 8 / MariaDB
- `mod_rewrite` (или эквивалент для `/api/...`)

## Установка

1. Создайте БД и пользователя MySQL.
2. Скопируйте `.env.example` → `.env`, заполните `DB_*` и длинный случайный `APP_KEY` (32+ символов).
3. Залейте файлы на хостинг. Если сайт не в корне домена, поправьте `RewriteBase` в `.htaccess`.
4. Откройте сайт в браузере: миграции применятся сами при первом запросе к API.

Права: каталог `storage/` должен быть доступен на запись веб-серверу.

## Вход для участников

- Регистрация: ник + PIN (4–6 цифр) + цвет аватара.
- Повторный вход: тот же ник + PIN.
- Ник сохраняется в `localStorage` для удобства; PIN — нет.

## API (кратко)

- `POST /api/register` `{nickname,pin,avatar_color}`
- `POST /api/login` `{nickname,pin}`
- `POST /api/logout`
- `GET /api/me`
- `GET /api/chats`
- `POST /api/chats/dm` `{user_id? , nickname?}`
- `GET /api/chats/{id}/messages?after_id=&before_id=&limit=`
- `POST /api/chats/{id}/messages` `{text, client_msg_id?}`
- `GET /api/users?q=`

## Локально

```bash
cd www
cp .env.example .env   # заполнить DB_* и APP_KEY
php -S 127.0.0.1:8080 router.php
```

Открыть http://127.0.0.1:8080/

## Пересборка / доработка

Готовый промпт для Cursor: [`PROMPT-v2.md`](PROMPT-v2.md).
