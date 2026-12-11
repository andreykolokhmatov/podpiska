import { texts as botTexts } from '@/bot/texts';
import {
  BULK_CANDIDATES_MAX,
  DAILY_BUILDS,
  DAILY_PDF_SENDS,
  INTERESTS_MAX,
  type ApiErrorCode,
  type IssueErrorCode,
} from '@/miniapp/contract';

/** Client-only failure: fetch rejected or the response was not the contract's JSON. */
export type ClientErrorCode = ApiErrorCode | 'network';

/** Same repo as SOURCE_URL in src/bot/texts.ts; duplicated so client code stays off bot modules. */
export const SOURCE_URL = 'https://github.com/andreykolokhmatov/podpiska';

/** Bot usernames come from GET /api/public/bot: each self-hosted instance has its own bot. */
export const botUrl = (username: string): string => `https://t.me/${username}`;

const restart = 'Закройте и откройте приложение заново.';

export const apiErrorText: Record<ClientErrorCode, string> = {
  unauthorized: `Не получилось проверить вход. ${restart}`,
  expired: `Сессия устарела. ${restart}`,
  bad_request: 'Некорректный запрос. Обновите приложение и попробуйте ещё раз.',
  not_found: 'Не нашли то, что вы ищете. Возможно, его уже удалили.',
  too_long: `Слишком длинный текст: не больше ${INTERESTS_MAX} символов.`,
  busy: 'Выпуск уже собирается – дождитесь его.',
  limit: `На сегодня выпуски закончились: не больше ${DAILY_BUILDS} в день. Возвращайтесь завтра.`,
  limit_global: 'Редакция сегодня перегружена. Попробуйте собрать выпуск завтра.',
  no_channels: 'Сначала добавьте хотя бы один канал.',
  channel_limit: 'Достигнут лимит каналов в подписке.',
  lookup_limit: 'На сегодня проверки новых каналов закончились. Остальные можно проверить завтра.',
  private: botTexts.private,
  invalid: botTexts.invalid,
  channel_not_found: botTexts.notFound,
  retry_later: botTexts.retryLater,
  misconfigured: 'Сервис настроен не до конца. Попробуйте позже.',
  internal: botTexts.failure,
  private_instance: 'Это частный экземпляр Подписки – пользоваться им может только его владелец.',
  cannot_message:
    'Бот не может вам написать. Откройте чат с ботом, нажмите «Старт» и попробуйте ещё раз.',
  network: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
};

/** channel_limit carries the actual max; everything else is static copy. */
export function errorText(code: ClientErrorCode, limit?: number): string {
  if (code === 'channel_limit' && limit !== undefined) return botTexts.limit(limit);
  return apiErrorText[code];
}

const notCounted = 'Попытка не засчитана.';

export const issueErrorText: Record<IssueErrorCode, string> = {
  no_channels: 'В подписке нет каналов – добавьте хотя бы один.',
  no_posts: `В ваших каналах не было постов за последние сутки. ${notCounted}`,
  collect_failed: `Не получилось прочитать каналы: Telegram не ответил. Попробуйте позже. ${notCounted}`,
  digest_failed: 'Редакция не смогла прочитать каналы. Попробуйте ещё раз.',
  no_news: `Посты за сутки есть, но новостей среди них нет – только личные заметки, репосты или мемы. Добавьте каналы, где пишут новости. ${notCounted}`,
  timeout: `Сборка заняла слишком много времени. Попробуйте ещё раз. ${notCounted}`,
  llm_quota: 'Закончилась дневная квота LLM – попробуйте завтра или смените ключ',
  internal: 'Что-то пошло не так при сборке. Попробуйте ещё раз.',
};

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const pluralIssues = (n: number) => plural(n, 'выпуск', 'выпуска', 'выпусков');

/**
 * no_news names what was read, so the reader sees the channels are the problem (digests do not
 * depend on interests). "в 1 из 2 каналов" also tells that the other channel was silent.
 */
export function issueFailureText(
  code: IssueErrorCode,
  found: { posts: number; channels: number } | undefined,
  channelCount: number,
): string {
  if (code !== 'no_news' || !found || found.posts === 0) return issueErrorText[code];
  const where =
    found.channels < channelCount
      ? `в ${found.channels} из ${channelCount} ${plural(channelCount, 'канала', 'каналов', 'каналов')}`
      : 'в ваших каналах';
  const posts = `${found.posts.toString()} ${plural(found.posts, 'пост', 'поста', 'постов')}`;
  return `${posts} за сутки ${where} – и ни одной новости: только личные заметки, репосты или мемы. Добавьте каналы, где пишут новости. ${notCounted}`;
}

export const t = {
  appName: 'Подписка',
  outside: {
    title: 'Откройте в Telegram',
    text: 'Подписка работает внутри Telegram: там она собирает газету из ваших каналов.',
    button: (username: string) => `Открыть @${username}`,
  },
  privateInstance: {
    title: 'Это частный экземпляр',
    text: 'Подпиской на этом боте пользуется только его владелец. Свою можно поднять бесплатно за 10 минут.',
    button: 'Как поднять свою',
  },
  loadFailed: 'Не удалось загрузить',
  retry: 'Повторить',
  onboarding: {
    title: 'Весь Telegram в одной подписке',
    text: 'Добавьте публичные каналы и расскажите, что вам интересно. Подписка соберёт из них газету.',
    features: [
      { id: 'channels', text: 'Любые публичные каналы – без подписки на них' },
      { id: 'interests', text: 'Отбор и пересказ по вашим интересам' },
      { id: 'paper', text: 'Как настоящая газета: рубрики и ссылка на каждый пост' },
    ],
    privacy: 'Политика конфиденциальности',
    start: 'НАЧАТЬ',
  },
  hub: {
    selfHost: 'Запустить свою Подписку ↗',
    title: 'Подписка',
    latestHeader: 'ПОСЛЕДНИЙ ВЫПУСК',
    newIssueHeader: 'НОВЫЙ ВЫПУСК',
    read: 'Читать',
    emptyTitle: 'Здесь появится ваша газета',
    emptyNoChannels: 'Добавьте каналы ниже, и редакция соберёт из них первый выпуск.',
    emptyReady: 'Нажмите «Собрать выпуск» – первый номер будет готов через пару минут.',
    channelsHeader: (count: number) => (count > 0 ? `КАНАЛЫ · ${count}` : 'КАНАЛЫ'),
    addChannel: 'Добавить канал',
    showAll: (count: number) => `Показать все (${count})`,
    channelsFooter: 'Только публичные каналы. Подписываться на них не нужно.',
    interestsHeader: 'ИНТЕРЕСЫ',
    interestsEmpty: 'Не заданы',
    interestsEmptyHint: 'Расскажите, о чём писать подробнее, а что пропускать',
    interestsFooter: 'Редакция отбирает и сокращает новости по этому описанию.',
    archive: 'Архив выпусков',
    quotaLeft: (n: number) => `Можно собрать ещё ${n} ${pluralIssues(n)} сегодня.`,
    quotaNone: 'На сегодня выпуски закончились – завтра можно снова.',
    needChannels: 'Чтобы собрать выпуск, добавьте хотя бы один канал.',
    build: 'СОБРАТЬ ВЫПУСК',
    buildNow: 'Собрать сейчас',
    buildingTitle: 'Выпуск собирается',
    buildingSubtitle: 'Обычно это занимает 1–3 минуты',
    failedTitle: 'Не удалось собрать выпуск',
    slowTitle: 'Собирается дольше обычного',
    slowSubtitle: 'Загляните чуть позже – выпуск появится в архиве',
    openingTitle: 'Выпуск готов',
    openingSubtitle: 'Открываем газету…',
  },
  progress: {
    collecting: 'Собираем посты…',
    // done/total count (channel, day) digests, not channels: a percentage avoids «16/24» for 12 channels.
    digestingCounted: (done: number, total: number) =>
      `Читаем каналы · ${Math.round((done / total) * 100)}%`,
    digesting: 'Читаем каналы…',
    composing: 'Верстаем номер…',
  },
  channels: {
    backHome: 'На главную',
    addHeader: 'ДОБАВИТЬ КАНАЛ',
    placeholder: '@username или t.me/username',
    addFooter: 'Только публичные каналы. Можно вставить ссылку на канал или на пост.',
    add: 'ДОБАВИТЬ',
    listHeader: (count: number, limit: number | null) =>
      limit === null ? `КАНАЛЫ · ${count}` : `КАНАЛЫ · ${count} ИЗ ${limit}`,
    bulkEntry: 'Добавить списком',
    unavailable: 'Не получилось прочитать канал',
    remove: 'Удалить',
    confirmTitle: 'Удалить канал?',
    confirmText: (name: string) => `${name} больше не попадёт в ваши выпуски.`,
    emptyTitle: 'Пока нет каналов',
    emptyText: 'Добавьте первый канал – например, @username любимого издания.',
    added: (name: string) => `${name} добавлен`,
    exists: (name: string) => `${name} уже в подписке`,
  },
  bulk: {
    backToChannels: 'К каналам',
    pasteHeader: 'СПИСОК КАНАЛОВ',
    placeholder: 'Вставьте ссылки t.me, @имена или любой текст, где они упоминаются',
    pasteFooter: 'Найдём в тексте публичные каналы. Сам текст никуда не отправляется.',
    find: 'НАЙТИ КАНАЛЫ',
    nothingFound: 'В тексте не нашлось ссылок на публичные каналы.',
    checkingHeader: 'ПРОВЕРЯЕМ КАНАЛЫ',
    checked: (done: number, total: number) => `Проверено ${done} из ${total}`,
    listHeader: (n: number) => `НАЙДЕНО · ${n}`,
    selectAll: 'Выбрать все',
    selectNone: 'Снять выбор',
    retry: 'Проверить ещё раз',
    status: {
      found: null,
      subscribed: 'Уже в подписке',
      bot: 'Бот',
      invalid: 'Некорректное имя',
      private: 'Приватный канал',
      not_found: 'Не найден или закрыт',
      retry_later: 'Не удалось проверить',
      pending: 'Проверяем…',
      unchecked: 'Не проверен',
    },
    add: (n: number) => `ДОБАВИТЬ ${n}`,
    canAdd: (remaining: number, limit: number) => `Можно ещё ${remaining} из ${limit}`,
    skipped: (n: number) =>
      `Пропущено: ${n} ${plural(n, 'приватная или служебная ссылка', 'приватные или служебные ссылки', 'приватных или служебных ссылок')}.`,
    truncated: `Показаны первые ${BULK_CANDIDATES_MAX} каналов.`,
    added: (n: number) =>
      `${plural(n, 'Добавлен', 'Добавлено', 'Добавлено')} ${n} ${plural(n, 'канал', 'канала', 'каналов')}`,
    overLimit: (n: number) =>
      `${n} ${plural(n, 'канал не поместился', 'канала не поместились', 'каналов не поместились')} в лимит`,
    noneAdded: 'Новых каналов нет – выбранные уже в подписке.',
  },
  interests: {
    header: 'ЧТО ВАМ ИНТЕРЕСНО',
    placeholder: 'Например: коротко про новости Омска, больше про экономику, без спорта',
    counter: (n: number) => `${n} / ${INTERESTS_MAX}`,
    footer: 'Редакция использует это только чтобы отбирать и сокращать новости.',
    examplesHeader: 'ПРИМЕРЫ',
    examples: [
      'Больше про экономику',
      'Коротко про политику',
      'Технологии и ИИ',
      'Новости моего города',
      'Без спорта',
      'Наука и космос',
    ],
    save: 'СОХРАНИТЬ',
  },
  archive: {
    header: 'ВЫПУСКИ',
    more: 'Показать ещё',
    emptyTitle: 'Выпусков пока нет',
    emptyText: 'Соберите первый выпуск на главной – он появится здесь.',
    edit: 'Изменить',
    done: 'Готово',
    editFooter: 'Нажмите на выпуск, чтобы удалить его.',
    deleteLabel: (number: number) => `Удалить выпуск №\u00A0${number}`,
    deleteTitle: (number: number) => `Удалить выпуск №\u00A0${number}?`,
    deleteText: 'Выпуск пропадёт из архива, ссылка на него перестанет открываться.',
    deleteConfirm: 'Удалить',
    deleteBusy: 'Этот выпуск ещё собирается – удалить его можно после сборки.',
  },
  schedule: {
    hubHeader: 'СЛЕДУЮЩИЙ ВЫПУСК',
    off: 'Выключено',
    pausedLine: 'Приостановлено – включите снова',
    needIssue: 'Начнётся после первого выпуска',
    needPermission: 'Нужно разрешение на сообщения',
    switchLabel: 'Собирать автоматически',
    frequencyHeader: 'КАК ЧАСТО',
    frequencies: { 1: 'Каждый день', 3: 'Раз в 3 дня', 7: 'Раз в неделю' },
    frequencyShort: { 1: 'каждый день', 3: 'раз в 3 дня', 7: 'раз в неделю' },
    time: 'Время выхода',
    today: 'сегодня',
    tomorrow: 'завтра',
    timeZone: (name: string) => `Часовой пояс: ${name}`,
    offNote: 'Газета будет приходить в бот сама – в выбранный день и час.',
    pausedNote:
      'Приостановлено: последние выпуски остались непрочитанными или бот не смог их прислать. Включите, чтобы продолжить.',
    firstIssueNote:
      'Первый автоматический выпуск придёт после того, как вы соберёте газету вручную.',
    permissionNote: 'Чтобы присылать выпуски, боту нужно разрешение писать вам.',
    deniedNote: 'Без разрешения на сообщения бот не сможет присылать выпуски.',
    nextNote: (when: string) => `Следующий выпуск – ${when}.`,
    save: 'СОХРАНИТЬ',
  },
  issueActions: {
    share: 'Поделиться',
    pdf: 'Получить PDF',
    trigger: 'Поделиться выпуском или получить PDF',
    menuTitleBare: 'Выпуск',
    menuText: 'Поделитесь газетой с друзьями или получите её PDF – бот пришлёт файл вам в личку.',
    errorTitle: 'Не получилось',
    shareFailed: 'Не удалось поделиться выпуском. Попробуйте ещё раз.',
    pdfFailed: 'Не удалось отправить PDF. Попробуйте ещё раз.',
    pdfLimit: `Можно отправить до ${DAILY_PDF_SENDS} PDF в день – попробуйте завтра.`,
    pdfSentTitle: 'PDF готов',
    pdfSent: 'Бот прислал файл вам в личку.',
  },
  issueTitle: (number: number) => `Выпуск №\u00A0${number}`,
  issueMeta: (number: number, dateline: string) => `№ ${number} · ${dateline}`,
} as const;
