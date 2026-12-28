# Схема базы

Канонический DDL ядра:

- `packages/core/src/database/migrations/postgres/001_initial_schema.ts` — первый шаг; `migratePostgres` выполняет его и следующие файлы из `migrations.ts`;
- `packages/core/src/database/migrations/sqlite/001_initial_schema.ts` — то же для SQLite и D1;
- рядом `postgres.sql` и `sqlite.sql` — копии первого шага для чтения, раннер их не открывает;
- `schema.ts` реэкспортирует SQL первого шага;
- типы строк — `packages/core/src/database/client/schema.ts`.

Журнал `_katecms_migrations` хранит id каждого выполненного шага. Повторный старт пропускает id, которые уже записаны. Старая строка `katecms` считается выполненным `001_initial_schema`. Дополнение по-прежнему передаёт свой `schemaId` и `schemaSql`.

Postgres дополнительно создаёт функции `cms_set_updated_at` и `cms_prevent_hierarchy_cycle` и триггеры на `collections` и `dictionaries`.

## Следующая миграция

Пока пакет в бете, изменения схемы ядра дописывают в `001_initial_schema` обоих движков и в копии `sqlite.sql` / `postgres.sql`. Отдельные `002_` не заводят. Раннер не ищет файлы по имени. На базе, где `001_initial_schema` уже записан, его SQL больше не запустится: новую таблицу или колонку на такой базе добавляют вручную.

Если меняется форма строки, правьте `packages/core/src/database/client/schema.ts`. Затем `pnpm --filter @katecms/core test`.

После беты новый шаг снова будет парой файлов и строкой в обоих списках. Имена, один и тот же номер в обоих движках:

- `packages/core/src/database/migrations/sqlite/002_add_user_locale.ts`
- `packages/core/src/database/migrations/postgres/002_add_user_locale.ts`

`id` совпадает с именем файла: три цифры, подчёркивание, дальше только `a-z`, цифры и `_`. Номер больше предыдущего шага. SQL у движков разный.

SQLite:

```ts
export const id = '002_add_user_locale'

export const sql = `ALTER TABLE users ADD COLUMN locale TEXT NOT NULL DEFAULT 'en'`
```

Postgres:

```ts
export const id = '002_add_user_locale'

export const sql = `ALTER TABLE users ADD COLUMN locale text NOT NULL DEFAULT 'en'`
```

Тот же шаг в `packages/core/src/database/migrations/sqlite/migrations.ts` и в `postgres/migrations.ts`, после уже существующих:

```ts
import { id as addUserLocaleId, sql as addUserLocaleSql } from './002_add_user_locale'

export const migrations = [
  { id, sql },
  { id: addUserLocaleId, sql: addUserLocaleSql },
]
```

При старте сервера и при вызове `migrateSqlite` / `migratePostgres` выполнятся id, которых ещё нет в `_katecms_migrations`. Повторный старт их пропустит. Файлы `sqlite.sql` и `postgres.sql` остаются копией только первого шага, следующие миграции в них не дописывают.

`schemaId` дополнения не должен совпадать с id шага ядра и со старым id `katecms`.

Откат — `rollbackSqlite` / `rollbackPostgres`. Снимается один последний шаг ядра, его id удаляется из журнала. `001_initial_schema` не откатывается. У обратимого шага в том же файле есть `down`; без него откат этого шага отказывается и базу не меняет. `down` не содержит свой `BEGIN` / `COMMIT`.

```ts
export const down = `ALTER TABLE users DROP COLUMN locale`
```

`checkDatabaseIntegrity(db)` только читает. В отчёте `{ ok, issues }` — опубликованная запись без даты, битая ссылка на автора или родителя, родитель другого типа или в корзине, цикл иерархии. Строки не удаляются и не правятся.

## Таблицы ядра

### `users`

| Колонка | Смысл |
| --- | --- |
| `id` | Ключ |
| `email` | Уникальный, в запросах lower-case |
| `password_hash` | scrypt-строка |
| `name` | Имя или NULL |
| `avatar` | JSON медиа или NULL |
| `role` | Slug роли, дефолт на стороне приложения |
| `status` | `active` или `banned` |
| `session_version` | Растёт при смене пароля |
| `created_at`, `updated_at` | Метки. `updated_at` на Postgres двигает триггер |

### `collections`

| Колонка | Смысл |
| --- | --- |
| `id` | Ключ |
| `type` | Slug коллекции из конфига |
| `status` | `published`, `draft`, `trash` |
| `slug`, `title` | На записи trim |
| `fields` | JSON значений полей |
| `blocks` | JSON массива экземпляров. Дефолт `[]`. Редактор Nuxt колонку не заполняет |
| `author_id` | Пользователь или NULL после удаления автора |
| `parent_id` | Родитель того же `type` |
| `menu_order` | Порядок |
| `password_hash` | Колонка есть. Обработчики модуля пароль записи не ставят |
| `created_at`, `updated_at`, `published_at` | `published_at` заполняется при первой публикации, если даты ещё не было |

Уникальность соседей: `(type, parent_id, slug)`.

### `collection_meta`

PK `(collection_id, key)`, `value` JSON. Произвольные пары. SEO дополнения пишет в свои таблицы, не сюда. `fieldsQuery` эту таблицу не видит.

### `collection_revisions`

`id`, `collection_id`, `author_id`, `data` JSON, `created_at`. Строки не обновляются. Удаление записи снимает ревизии каскадом.

### `media`

`filename` уникален. `mime_type`, `filesize`, `width`, `height`, `alt`, `caption`, `uploaded_by`, `variants` JSON, `variants_status` (`none`, `pending`, `ready`, `failed`), метки времени. Байты лежат в `public/uploads`, не в базе.

### `dictionaries`

`slug`, `title`, `type` (slug словаря из конфига), `fields` JSON, `parent_id`, метки. Уникальность соседей как у коллекций. Удаление обнуляет `parent_id` детей и снимает связи.

### `collection_dictionaries`

PK `(collection_id, dictionary_id)`. Отдельной уникальности «один термин типа на запись» нет: её включает флаг `multiple` в адаптере. `setCollectionDictionaries` заменяет весь набор.

### `options`

PK `(key, locale)`. `value` — любой JSON, в том числе не объект. Схема полей в строке не хранится. `locale` — пустая строка, пока `katecms.locales` не задавали; если задан один язык — его код; если языков два и больше — код языка контента. Служебный ключ `katecms.homepage` пишется с пустым `locale`.

### `password_resets`

`id`, `user_id`, `token_hash`, `expires_at`, `created_at`. В строке лежит SHA-256 хеш токена, не сам токен из ссылки. У пользователя одна живая строка: новый запрос сброса удаляет прежние. Срок — один час. Успешная смена пароля удаляет строки этого пользователя. Удаление пользователя снимает их каскадом.

## Таблицы форм

Их создаёт `ensureFormTables` в `packages/katecms-form-builder/src/runtime/server/utils/schema.ts` при старте серверного плагина, отдельным SQL для Postgres и SQLite. В журнал ядра эти `CREATE TABLE IF NOT EXISTS` не завязаны на версию колонок: повтор безопасен, смена колонки — нет.

| Таблица | Колонки |
| --- | --- |
| `katecms_forms` | `id`, `name`, `content` (JSON текстом), `created_at`, `updated_at` |
| `katecms_form_submissions` | `id`, `form_id`, `ip`, `created_at` |
| `katecms_form_submission_values` | `id`, `submission_id`, `field_key`, `value` |
| `katecms_form_mail` | Одна строка `id = 1`: `host`, `port`, `encryption` (`none`, `starttls`, `ssl`), `username`, `password`, `from_email`, `from_name` |

Файлы заявок лежат в каталоге `katecmsFormBuilder.uploadDir`, не в таблице. В значении хранится ссылка, скачивание идёт отдельной ручкой с проверкой права.

## Таблицы SEO

Их создаёт пакет SEO в `runtime/server/utils/documents.ts` и `redirects.ts`.

| Таблица | Назначение |
| --- | --- |
| `seo_documents` | Документ `kind` + `entry_id`: title, description, canonical, noindex, nofollow, для сайта ещё site name, separator, template, image |
| `seo_redirects` | `from_path`, `to_path`, `status_code` |

`kind` принимает `site`, `entry`, `term`. Уникальность — пара `(kind, entry_id)`. Строка сайта пишется с `kind = 'site'` и `entry_id = 0`. Запись и термин используют свой id. От `kind` зависят голова страницы и sitemap.
