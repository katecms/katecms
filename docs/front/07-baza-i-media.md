# База, медиа и секрет сессии

Это настройки, которые хост задаёт снаружи модуля: объект в `nuxt.config` и переменные процесса.

## Переменные окружения

Файл `.env` лежит в корне Nuxt-приложения, рядом с `nuxt.config.ts`. Его подхватывает Nuxt. Ядро `@katecms/core` файл не читает: переменные разбирает модуль `katecms`, а `DATABASE_URL` ещё и дополнения SEO и форм, когда открывают ту же базу.

Пустая строка считается незаданной. Значение из ключа `katecms` в конфиге важнее переменной. Секреты попадают только в серверный `runtimeConfig.katecms`, не в `public`.

| Переменная | Когда нужна | Куда попадает |
| --- | --- | --- |
| `MIRAICMS_SESSION_PASSWORD` | Подпись cookie `katecms_session`. В production строка короче 32 символов даёт 500. В development модуль берёт запасной секрет и пишет предупреждение | Только сессия. Ключа в `katecms` нет |
| `MIRAICMS_TRUST_PROXY` | Перед Node стоит свой прокси и только он дописывает `X-Forwarded-For`. Иначе не задавать | Лимит входа, регистрации и отправки форм, IP заявки. Разбор значений — ниже |
| `DATABASE_URL` | `driver: 'postgres'` и пустой `database.url` | Строка подключения Postgres у модуля, SEO и форм |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` | Пустые поля `media.s3` при `driver: 's3'` | Те же поля бакета. Регион по умолчанию `us-east-1`, если пусты и конфиг, и `S3_REGION` |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Запас для ключей S3, если `S3_ACCESS_KEY_ID` и `S3_SECRET_ACCESS_KEY` пусты | `media.s3.accessKeyId` и `secretAccessKey` |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_URL` | Пустые поля `media.r2` при `driver: 'r2'` | Те же поля. Без `R2_PUBLIC_URL` и без `CDN_BASE_URL` драйвер остаётся `local` |
| `CDN_BASE_URL` | Пустой `media.cdn.baseUrl` | Публичный адрес файла. Нужен абсолютный `http://` или `https://` |

Сами переменные S3, R2 и CDN не переключают `media.driver`. Драйвер задаётся в конфиге. SMTP форм в `.env` нет: он хранится в базе.

```env
# В production — случайная строка от 32 символов.
MIRAICMS_SESSION_PASSWORD=
MIRAICMS_TRUST_PROXY=1
DATABASE_URL=postgres://postgres:admin@127.0.0.1:5432/katecms
S3_BUCKET=
S3_REGION=
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_PUBLIC_URL=
R2_ACCOUNT_ID=
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_PUBLIC_URL=
CDN_BASE_URL=
```

## База

```ts
interface DatabaseConfig {
  driver?: 'postgres' | 'sqlite'
  url?: string
  sqliteFilename?: string
}
```

Правила выбора движка (их применяет уже адаптер через `resolveDatabaseTarget`):

1. Явный `driver` побеждает.
2. Иначе непустой `url` выбирает Postgres.
3. Иначе SQLite.

Дефолт файла — `data/katecms.db` относительно `rootDir` приложения. `:memory:` и `file:` URI модуль не переписывает.

Нужен PostgreSQL 15+ (`NULLS NOT DISTINCT` в уникальных индексах). Если `driver: 'postgres'` и `url` пустой, адаптер берёт `DATABASE_URL` из таблицы выше.

```ts
database: {
  driver: 'postgres',
  url: 'postgres://postgres:admin@127.0.0.1:5432/katecms',
}
```

При старте Nitro модуль применяет пронумерованные миграции по журналу `_katecms_migrations` и на Postgres синхронизирует JSONB-индексы полей с `indexed: true`. Повторный старт уже записанные id пропускает. Новый шаг схемы — [следующая миграция](../back/07-shema.md#следующая-миграция).

SQLite-файл открывается через `better-sqlite3`, для файла включаются `busy_timeout` и WAL. Каталог родителя создаётся сам.

## Медиа

Каталог локальных файлов — `<rootDir>/public/uploads`. Модуль прописывает его в resolved config и не копирует `public/uploads` в серверный бандл (`nitro.ignore`). Для `driver: 's3'` байты уходят в бакет, а ссылка берётся из `s3.publicUrl` или из адреса бакета. Для `driver: 'r2'` байты уходят в Cloudflare R2, а ссылка берётся из `r2.publicUrl`. `cdn.baseUrl`, если задан, подменяет ссылку у любого драйвера и сам файлы не хранит. Пустые поля этих блоков модуль добирает из переменных в таблице выше.

| Поле | Дефолт | Смысл |
| --- | --- | --- |
| `driver` | `local` | Куда писать байты. `local` — каталог ниже. `s3` — бакет `s3`. `r2` — Cloudflare R2. Другое имя даёт warning и остаётся `local` |
| `s3` | — | Для `driver: 's3'` нужны `bucket`, `accessKeyId`, `secretAccessKey`. Без них остаётся `local`. Регион по умолчанию `us-east-1`. `endpoint` включает path-style. `publicUrl` — адрес бакета в браузере |
| `r2` | — | Для `driver: 'r2'` нужны `accountId`, `bucket`, `accessKeyId`, `secretAccessKey`. Регион `auto`. `publicUrl` — публичный адрес бакета. Без него нужен `cdn.baseUrl`, иначе остаётся `local` |
| `cdn.baseUrl` | — | Абсолютный `http(s)` адрес ссылок. Файлы по-прежнему пишет `driver` |
| `maxFileSize` | `10` | Лимит загрузки в мегабайтах. `≤ 0` отбрасывается с warning |
| `allowedMimeTypes` | jpeg, png, webp, gif, pdf, mp4 | Пустой массив запрещает всё. Ключ отсутствует — этот список. `image/svg+xml` в дефолт не входит; если добавить, файл отдаётся как скачивание, а не как страница |
| `maxInputPixels` | `50_000_000` | Бюджет `width × height` для вариантов. Более крупный исходник уменьшается. Заголовок выше 16383×16383 отвергается до декодирования |
| `avif` | `false` | `true` или `{ quality }` от 1 до 100, иначе 80 |
| `webp` | `false` | То же |
| `imageSizes` | `[]` | Пресеты. Имя `full` зарезервировано и игнорируется |

Пресет: `name`, `width?`, `height?` (`0` или пропуск — пропорционально другой стороне), `crop?` (`true` = cover, иначе inside). Увеличения сверх исходника нет.

Варианты строятся для jpeg/png/webp. SVG, PDF и GIF остаются как есть. Матрица: включённые avif/webp полного размера плюс каждый пресет в оригинальном формате и в доп. форматах. Имена вида `photo.webp` и `photo-480x480.webp`.

Поля `image` / `file` / `gallery` могут сузить MIME и размер ещё и у себя. Глобальный список и `maxFileSize` всё равно действуют.

Файлы `local` отдаются по `/uploads/**`. Заголовок ответа зависит от расширения: SVG и HTML-подобные типы не открываются как документ страницы. Объекты `s3` и `r2` по этому пути не проксируются. CDN должен сам забирать файл у драйвера.

## Сессия

Cookie `katecms_session`, httpOnly, `SameSite=Lax`, `Secure` на https, срок 7 суток. Внутри — id пользователя и `session_version`. Смена пароля увеличивает версию в базе, старая cookie перестаёт подходить. Заблокированный статус `banned` тоже считается выходом.

Секрет подписи:

| Среда | Поведение |
| --- | --- |
| production | `MIRAICMS_SESSION_PASSWORD` длиной от 32 символов. Иначе 500 |
| development | Та же переменная, если она длинная. Иначе встроенный запасной секрет и предупреждение в лог |

Пароль пользователя хранится как scrypt-строка `scrypt$N$r$p$<saltHex>$<hashHex>`. Длина от 8 до 1024 символов. Проверка формата — `validatePassword` / `validateEmail` в ядре. Сообщения об ошибках английские.

## Адрес клиента за прокси

Лимит входа, лимит регистрации и лимит отправки форм считают клиента по адресу сокета. Туда же пишется IP заявки формы. Заголовок `X-Forwarded-For` без настройки не читается: иначе отправитель сам выбирает корзину лимита.

`MIRAICMS_TRUST_PROXY` включает чтение заголовка, когда перед Node стоит свой обратный прокси и только он дописывает адрес.

| Значение | Что берётся |
| --- | --- |
| не задано, пусто, `0`, `false`, `off` | Сокет. Заголовок игнорируется |
| `1`, `true`, `on` | Один прокси. Из списка адресов берётся тот, который дописал этот прокси |
| целое `N` от 1 | `N` прокси с конца списка `X-Forwarded-For` |
| дробь, отрицательное, прочий текст | Как «не доверять»: снова сокет |

Если в списке меньше адресов, чем заявлено прокси, модуль тоже остаётся на сокете. На процессе, который принимает браузер напрямую, переменную не задают.
