<h1 align="center">Подписка</h1>

<p align="center">
  Персональная газета из публичных Telegram-каналов – прямо в Telegram Mini App.
</p>

<p align="center">
  <a href="https://t.me/podpiska_news_bot">Демо: @podpiska_news_bot</a> ·
  <a href="#свой-экземпляр-за-10-минут">Свой экземпляр</a> ·
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg" align="top"></a>
</p>

<p align="center">
  <img src="docs/screenshots/newspaper.png" width="320" alt="Газета: шапка выпуска, «Погода в номере», «Цифра дня» и главная статья">
</p>

<table align="center">
  <tr>
    <td><img src="docs/screenshots/hub.png" width="200" alt="Главный экран Mini App"></td>
    <td><img src="docs/screenshots/add-channel.png" width="200" alt="Добавление канала"></td>
    <td><img src="docs/screenshots/schedule.png" width="200" alt="Расписание выпусков"></td>
    <td><img src="docs/screenshots/archive.png" width="200" alt="Архив выпусков"></td>
  </tr>
</table>

<!--
Скриншоты, которых пока нет (добавить, когда будут):
- уведомление бота «Выпуск №N готов» с кнопкой
- заполненный хаб с последним выпуском и каналами
- тёмная тема (хаб и газета)
- карточка выпуска в чужом чате («Поделиться»)
-->

Вы добавляете каналы и одной фразой описываете, что вам интересно. По расписанию сервис
собирает посты, LLM отбирает и пересказывает главное, а выпуск свёрстан как настоящая газета.
У каждой заметки есть ссылки на исходные посты: нажали – открылась новость.

## Что умеет

- **Mini App вместо команд.** Каналы, интересы, расписание и архив – в нативном интерфейсе
  Telegram. Бот нужен только для входа и уведомлений.
- **Газета, а не лента.** Главная тема, рубрики, «В двух словах», цитата, курьёзы, афиша;
  светлая и тёмная тема, одна колонка на телефоне и разворот на десктопе.
- **Ссылки на источники.** Под каждой заметкой – подписи-ссылки на конкретные посты
  `t.me/<канал>/<id>`.
- **Расписание.** Каждый день, раз в 3 дня или раз в неделю, в выбранный час и часовой пояс;
  бот присылает «Выпуск №N готов».
- **Каналы пачкой.** Вставьте текст со ссылками и `@username` – Mini App найдёт каналы и
  покажет чеклист. Можно и переслать боту пост из канала.
- **Поделиться и PDF.** Карточка выпуска в любой чат, PDF присылает бот в личку.
- **Экономно.** Выжимка канала за день кэшируется и переиспользуется всеми читателями:
  расход на LLM растёт с числом каналов, а не пользователей.

## Как это работает

```mermaid
flowchart LR
  A["t.me/s/&lt;канал&gt;<br>публичная веб-версия"] --> B["Сбор постов"]
  B --> C["Выжимка канала<br>быстрая модель<br>кэш: канал × день"]
  C --> D["Сборка выпуска<br>умная модель + ваши интересы"]
  D --> E["Газета /issue/&lt;id&gt;"]
  E --> F["Бот: «Выпуск №N готов»"]
```

- LLM возвращает только структуру выпуска (JSON), вёрстку делает шаблон.
- LLM никогда не пишет URL: она оперирует id постов, ссылки собирает код. Заметка без ссылки на
  пост не публикуется.
- Стек: TypeScript, Next.js (App Router) на Vercel, grammY, Postgres (Neon) + Drizzle,
  Vercel AI SDK (по умолчанию Gemini), @telegram-apps/telegram-ui, vitest.

## Свой экземпляр за 10 минут

Понадобятся аккаунты GitHub, [Vercel](https://vercel.com) (Hobby бесплатный) и Telegram.
Базу Neon Vercel создаст сам. Ничего ставить на компьютер не нужно.

После шагов 1–5 бот уже собирает выпуски. Vercel подключает расписание при деплое.
Включить получение выпусков можно в Mini App после первого выпуска.

<a id="deploy-env"></a>

### 1. Бот в @BotFather

Откройте [@BotFather](https://t.me/BotFather) → `/newbot`, придумайте имя и username.
Скопируйте токен вида `123456789:AAH…` – это `TELEGRAM_BOT_TOKEN`.

**Проверка:** бот открывается по ссылке `t.me/<username>`, токен сохранён.

### 2. Ключ API модели

Подойдёт API-ключ одного из провайдеров из таблицы ниже. Выберите строку с тем
провайдером, у которого получили ключ.

### 3. Ваш Telegram ID

Напишите [@userinfobot](https://t.me/userinfobot) – он ответит числовым id. Это
`OWNER_TELEGRAM_ID`: по умолчанию экземпляр частный и пускает только вас (см. [Доступ](#доступ)).

**Проверка:** у вас число, а не `@username`.

### 4. Deploy на Vercel

| Провайдер  | API-ключ                                                     | Запуск                                   |
| ---------- | ------------------------------------------------------------ | ---------------------------------------- |
| Gemini     | [Получить ключ](https://aistudio.google.com/apikey)          | [Деплой с Gemini][deploy-gemini]         |
| DeepSeek   | [Получить ключ](https://platform.deepseek.com/api_keys)      | [Деплой с DeepSeek][deploy-deepseek]     |
| OpenAI     | [Получить ключ](https://platform.openai.com/api-keys)        | [Деплой с OpenAI][deploy-openai]         |
| Claude     | [Получить ключ](https://console.anthropic.com/settings/keys) | [Деплой с Claude][deploy-anthropic]      |
| Groq       | [Получить ключ](https://console.groq.com/keys)               | [Деплой с Groq][deploy-groq]             |
| OpenRouter | [Получить ключ](https://openrouter.ai/keys)                  | [Деплой с OpenRouter][deploy-openrouter] |

1. Перейдите по ссылке в нужной строке. Vercel создаст копию репозитория в вашем GitHub.
2. Создайте базу Neon в регионе **Frankfurt (`aws-eu-central-1`)**.
   Vercel сам добавит `DATABASE_URL` и `DATABASE_URL_UNPOOLED`.
3. Вставьте токен бота, API-ключ модели и свой Telegram ID. Поле `LLM_PROVIDER`
   уже заполнено выбранным провайдером. Нажмите Deploy.

Для прокси или своего сервера есть [деплой с другим API][deploy-custom].
В этой форме укажите API-адрес, модели и режим JSON.

[deploy-gemini]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22gemini%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-deepseek]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22deepseek%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-openai]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22openai%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-anthropic]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22anthropic%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-groq]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22groq%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-openrouter]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER&envDefaults=%7B%22LLM_PROVIDER%22%3A%22openrouter%22%7D&envDescription=%D0%A2%D0%BE%D0%BA%D0%B5%D0%BD%20%D0%B1%D0%BE%D1%82%D0%B0%2C%20API-%D0%BA%D0%BB%D1%8E%D1%87%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8%20%D0%B8%20Telegram%20ID.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D
[deploy-custom]: https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska&project-name=podpiska&repository-name=podpiska&env=TELEGRAM_BOT_TOKEN,LLM_API_KEY,OWNER_TELEGRAM_ID,LLM_PROVIDER,LLM_BASE_URL,LLM_MODEL_FAST,LLM_MODEL_SMART,LLM_OPENAI_JSON_MODE&envDefaults=%7B%22LLM_PROVIDER%22%3A%22openai-compatible%22%2C%22LLM_OPENAI_JSON_MODE%22%3A%22schema%22%7D&envDescription=%D0%A3%D0%BA%D0%B0%D0%B6%D0%B8%D1%82%D0%B5%20%D0%B0%D0%B4%D1%80%D0%B5%D1%81%20API%20%D0%B8%20%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D0%B8.&envLink=https%3A%2F%2Fgithub.com%2Fandreykolokhmatov%2Fpodpiska%23deploy-env&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D

`APP_URL`, `TELEGRAM_WEBHOOK_SECRET` и `CRON_SECRET` вычисляются автоматически. Production-билд
сам применяет миграции базы и настраивает бота: webhook, `/start` и кнопку «Открыть» у поля
ввода (шаг `pnpm release` в `vercel.json`).

**Проверка:** в логе билда есть строки `migrations: … applied` и `bot configured`.

> После любого изменения переменных в Vercel (Settings → Environment Variables) сделайте
> **Redeploy** – иначе новые значения не подхватятся.

### 5. Первый выпуск

Напишите боту `/start` → «Открыть Подписку» → добавьте пару каналов и интересы →
«Собрать выпуск».

**Проверка:** через пару минут выпуск открывается в Mini App, а под заметками есть ссылки на посты.

### 6. Кнопка в профиле бота и «Поделиться»

Кнопка «Открыть» у поля ввода появляется сама, а кнопку в профиле бота (Main Mini App) Bot API
включать не умеет – это один клик руками: @BotFather → `/mybots` → ваш бот → **Bot Settings →
Configure Mini App → Enable Mini App** → адрес деплоя (`https://<проект>.vercel.app`). Без неё
карточка выпуска, которой вы поделились в другом чате, не откроет приложение.

**Проверка:** в профиле бота есть кнопка открытия приложения.

### 7. Расписание выпусков

После первого выпуска задайте дни, время и часовой пояс в Mini App. Vercel Schedules
проверяет готовые к запуску выпуски раз в час. На Hobby запуск проверки может
сдвигаться до 15 минут, затем идёт сборка выпуска. Настройки таймера входят в конфигурацию проекта. [Лимиты Vercel Schedules](https://vercel.com/docs/schedules/limits)

В Vercel → **Schedules** проверьте историю задачи `podpiska-tick`. Если уже настроен
cron-job.org, отключите внешнее задание после успешной проверки автоотправки на Vercel.

### 8. /setup – всё зелёное

Откройте `https://<проект>.vercel.app/setup`, вставьте токен бота (он проверяется на сервере
и нигде не сохраняется). Страница проверит переменные, базу и миграции, бота (webhook, кнопку
меню, Main Mini App), доступность моделей и расписание, а у красных пунктов подскажет, что сделать.
Кнопка «Настроить бота» повторно ставит webhook и меню; работает только на production-деплое.
Что-то не работает – начните отсюда.

**Проверка:** все пункты зелёные.

## LLM и деньги

| `LLM_PROVIDER` | Модель выжимок              | Модель выпуска          |
| -------------- | --------------------------- | ----------------------- |
| `gemini`       | `gemini-3.5-flash-lite`     | `gemini-3.5-flash-lite` |
| `deepseek`     | `deepseek-flash`            | `deepseek-flash`        |
| `openai`       | `gpt-5-mini`                | `gpt-5-mini`            |
| `anthropic`    | `claude-haiku-4-5-20251001` | `claude-sonnet-4-6`     |
| `groq`         | `openai/gpt-oss-20b`        | `openai/gpt-oss-120b`   |
| `openrouter`   | `openrouter/free`           | `openrouter/free`       |

Ключ задаётся в `LLM_API_KEY`. Для уже настроенных экземпляров по-прежнему работает
`LLM_PROVIDER=google` (включая пустое значение) и прежнее имя
`GOOGLE_GENERATIVE_AI_API_KEY`. Для [ProxyAPI](https://proxyapi.ru) с Gemini укажите
`LLM_PROVIDER=google` и `LLM_BASE_URL=https://api.proxyapi.ru/google/v1beta`.

Если нужно выбрать свои модели или адрес, задайте `LLM_MODEL_FAST`, `LLM_MODEL_SMART`
и `LLM_BASE_URL`. Для произвольного сервера используйте `LLM_PROVIDER=openai-compatible`
и укажите эти три настройки. Модели должны поддерживать Chat Completions и JSON Schema
или JSON Object. Для JSON Object задайте `LLM_OPENAI_JSON_MODE=object`.
В готовом варианте DeepSeek этот режим уже включён.

Бесплатные варианты есть у [Gemini](https://ai.google.dev/gemini-api/docs/rate-limits),
[Groq](https://console.groq.com/docs/rate-limits) и
[OpenRouter](https://openrouter.ai/docs/api/reference/limits).
У Groq на бесплатном тарифе большой выпуск может упереться в лимит токенов в минуту.
[OpenRouter Free](https://openrouter.ai/openrouter/free) выбирает доступную модель на каждый
запрос, поэтому качество и доступность могут меняться. OpenRouter передаёт запросы выбранным
поставщикам моделей. [Политика обработки данных OpenRouter](https://openrouter.ai/docs/guides/privacy/data-collection)
При ошибке 429 попробуйте `LLM_CONCURRENCY=1`. При исчерпании дневной квоты
придётся дождаться её обновления или выбрать другой тариф.

- **Хостинг.** Vercel Hobby и Neon Free хватает для личного использования. Hobby –
  некоммерческий тариф: если продаёте доступ к своему экземпляру, нужен Vercel Pro.

## Настройки

Обязательные переменные – в шагах выше. Остальные необязательны; полное описание – в
[`.env.example`](.env.example). После изменения – Redeploy.

| Переменная                    | По умолчанию                  | Что делает                                                                      |
| ----------------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| `PODPISKA_PUBLIC`             | пусто (частный)               | `1` – бот открыт для всех (старое имя `PUBLIC=1` тоже работает)                 |
| `ALLOWED_TELEGRAM_IDS`        | пусто                         | id через запятую, кому ещё можно в частный экземпляр                            |
| `PRIVACY_CONTACT`             | пусто                         | контакт для удаления данных на `/privacy`: username, email или https-ссылка     |
| `APP_URL`                     | домен Vercel                  | свой домен; https обязателен                                                    |
| `TELEGRAM_WEBHOOK_SECRET`     | из токена бота                | секрет webhook                                                                  |
| `CRON_SECRET`                 | из токена бота                | Bearer-секрет `/api/cron/tick`, ≥32 символов                                    |
| `LLM_PROVIDER`                | `google`                      | Готовые настройки провайдера или произвольный API                               |
| `LLM_BASE_URL`                | API провайдера                | Обязателен для `openai-compatible`                                              |
| `LLM_OPENAI_JSON_MODE`        | `schema`                      | `object` для совместимых моделей с режимом JSON Object                          |
| `LLM_MODEL_FAST`              | по провайдеру                 | модель выжимок каналов                                                          |
| `LLM_MODEL_SMART`             | по провайдеру                 | модель сборки выпуска                                                           |
| `LLM_CONCURRENCY`             | `3` (`1` у Groq и OpenRouter) | параллельных вызовов LLM, 1..10                                                 |
| `MAX_CHANNELS_PER_USER`       | `50`                          | лимит каналов на пользователя                                                   |
| `MAX_BUILDS_PER_DAY_GLOBAL`   | `30`                          | сборок в день на всех, ручных и по расписанию (плюс 3 ручных в день на каждого) |
| `MAX_CHANNEL_LOOKUPS_PER_DAY` | `300`                         | проверок новых каналов в день на пользователя                                   |
| `TELEGRAM_BOT_USERNAME`       | пусто                         | плашка «Соберите свою газету → @bot» в конце выпуска                            |
| `PODPISKA_CREDIT`             | включено                      | `off` скрывает строку «Сделано на Подписке»                                     |
| `PODPISKA_SELF_HOST_LINK`     | пусто                         | HTTPS-ссылка на инструкцию «Запустить свою Подписку» внизу главной Mini App     |
| `TELEGRAM_DEV_BOT_TOKEN`      | пусто                         | второй (dev) бот, открывающий тот же сайт                                       |
| `SKIP_DB_MIGRATE`             | пусто                         | `1` – пропустить шаг release при деплое: ни миграций, ни настройки бота         |
| `CHROME_EXECUTABLE_PATH`      | пусто                         | только локально: Chrome для рендера PDF                                         |

## Доступ

- **Частный по умолчанию.** Пускает только `OWNER_TELEGRAM_ID`. У владельца нет дневного
  лимита ручных сборок.
- **Для семьи и друзей.** Добавьте их id в `ALLOWED_TELEGRAM_IDS` через запятую → Redeploy.
- **Для всех.** `PODPISKA_PUBLIC=1` → Redeploy; тогда `OWNER_TELEGRAM_ID` не обязателен. Подумайте о лимитах:
  LLM оплачиваете вы.

## Обновление

Кнопка Deploy **клонирует** репозиторий, а не форкает: кнопки «Sync fork» у копии нет.
Подтянуть свежую версию:

```sh
git clone https://github.com/<вы>/podpiska && cd podpiska
git remote add upstream https://github.com/andreykolokhmatov/podpiska.git
git pull --no-rebase --allow-unrelated-histories upstream main   # первый раз
git push
```

В следующие разы – `git pull --no-rebase upstream main` и `git push`. Если git сообщил о
конфликтах, возьмите версию upstream: `git checkout --theirs <файл>`, затем `git add <файл>`,
`git commit` и `git push`.

Push в `main` запускает деплой, миграции применятся сами.

Хотите обновляться в один клик – вместо кнопки сделайте **Fork** на GitHub, затем в Vercel
**Add New → Project → Import** этого форка, подключите Neon (Storage) и задайте те же три
переменные. Дальше обновление – «Sync fork» на GitHub.

## Локальная разработка

Нужны Node.js 22.17+ или 24+ и pnpm. Ставьте pnpm через `npm i -g pnpm`: corepack не входит в
Node 25+, а на Windows `corepack enable` часто падает с EPERM.

```sh
git clone https://github.com/andreykolokhmatov/podpiska && cd podpiska
pnpm install
cp .env.example .env        # заполните, каждая переменная там описана
pnpm db:migrate             # таблицы в вашей базе
pnpm dev
```

| Команда / адрес                                         | Что это                                            |
| ------------------------------------------------------- | -------------------------------------------------- |
| `http://localhost:3000/?mock=1`                         | Mini App на моках, без Telegram и бэкенда          |
| `http://localhost:3000/issue/preview?fixture=reference` | газета без базы (только в dev)                     |
| `pnpm bot:dev --expect-bot <dev_бот>`                   | бот в режиме polling, для dev-бота                 |
| `pnpm selfhost:check`                                   | тот же чеклист, что `/setup`, по локальному `.env` |
| `pnpm selfhost:check --apply --expect-bot <бот>`        | настроить бота и проверить                         |
| `pnpm selfhost:check --show-cron`                       | настройки задания cron-job.org с секретом          |
| `pnpm test`                                             | vitest, без реальных LLM и сети                    |
| `pnpm typecheck`, `pnpm lint`                           | типы и линтер                                      |
| `pnpm issue --user <telegram_id> --days 1`              | собрать выпуск из консоли (тратит LLM)             |

Mini App внутри Telegram открывается только по https: тестируйте на деплое или через туннель
к `pnpm dev` ([cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/),
[ngrok](https://ngrok.com)) и укажите его адрес в `APP_URL`.

**Миграции – expand/contract.** Миграция применяется до того, как новый код начнёт отвечать,
поэтому старый код должен работать с новой схемой: никаких `DROP` и `RENAME` в одном релизе с
кодом. Сначала добавить новое, в следующем релизе – убрать старое.

## С ИИ-агентом

Claude Code или Codex хорошо помогают с локальной разработкой: прочитать код, запустить
`pnpm selfhost:check` и разобрать его вывод, найти причину падения в логах. Но клики в Vercel,
@BotFather и кабинете API-провайдера делает человек: агенту не нужен доступ к вашим аккаунтам
и секретам.

## FAQ

**Какой ключ нужен для Claude или ChatGPT?**
Нужен отдельный серверный API-ключ из кабинета Anthropic или OpenAI. Подписка на чат
сама по себе API-ключа не выдаёт.

**Можно ли без Vercel?**
Да, если есть Node 22.17+, Postgres и публичный https-адрес: `pnpm build && pnpm start`,
`APP_URL` обязателен, миграции – `pnpm db:migrate`, бот – `pnpm bot:setup --expect-bot <бот>`.
PDF рендерит `@sparticuz/chromium`, он работает только на Linux serverless; в другом
окружении укажите `CHROME_EXECUTABLE_PATH`.

**Как запустить расписание на другом хостинге?**

Настройте почасовой `POST /api/cron/tick` с заголовком `Authorization: Bearer <CRON_SECRET>`.
Готовые параметры для cron-job.org есть в разделе «Резервный запуск расписания» на
`/setup` или в выводе `pnpm selfhost:check --show-cron`. GitHub Actions тоже можно
использовать как резерв через `.github/workflows/tick.yml` с секретами
`CRON_SECRET` и `APP_URL` в репозитории.

**Работает на localhost?**
Сайт и газета – да. Mini App в Telegram и webhook бота требуют https (см. туннель выше);
для бота локально есть `pnpm bot:dev`.

**Приватные каналы?**
Не поддерживаются: посты читаются из публичной веб-версии `t.me/s/<канал>`.

**Хватит ли места в Neon Free?**
Для личного использования – да, но посты пока не удаляются автоматически, база растёт со
временем. Очистка старых постов – в планах.

## Лицензия

[MIT](LICENSE). В конце каждой газеты по умолчанию есть небольшая строка «Сделано на
Подписке» со ссылкой на этот репозиторий. Её можно скрыть (`PODPISKA_CREDIT=off`), но если
оставите – будем благодарны: так о проекте узнают другие.
