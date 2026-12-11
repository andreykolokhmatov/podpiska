import { z } from 'zod';

import { botStatus, type BotStatus, type StatusApi } from '@/bot/configure';
import {
  EnvError,
  getAccessPolicy,
  getBotEnv,
  getCronEnv,
  getDatabaseUrl,
  getLlmEnv,
  parseEnv,
  type EnvSource,
} from '@/lib/env';
import { llmBaseURL, llmConfigFromEnv, type LlmConfig } from '@/llm/config';

import type { Check, CheckId } from './contract';

/** Read-only database probes; implementations must not write. */
export interface SetupDb {
  /** Rows in drizzle.__drizzle_migrations (0 when the table does not exist yet). */
  appliedMigrations(): Promise<number>;
  /** Users whose scheduled slot is older than `before` though a run may start. */
  overdueSchedules(before: Date): Promise<number>;
}

export interface CheckDeps {
  env: EnvSource;
  now: () => Date;
  /** Entries in drizzle/meta/_journal.json: what this code expects to be applied. */
  expectedMigrations: number;
  /** Called only when DATABASE_URL is valid. */
  db: () => SetupDb;
  /** Called only when the bot env is valid. */
  botApi: (token: string) => StatusApi;
  /** Used for exactly one GET {base}/models; never a generation request. */
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Per external call; default 10s. */
  timeoutMs?: number;
}

/** A slot this late was missed by more than one hourly tick. */
export const OVERDUE_MS = 2 * 3_600_000;
const DEFAULT_TIMEOUT_MS = 10_000;

const check = (id: CheckId, status: Check['status'], title: string, hint?: string): Check =>
  hint === undefined ? { id, status, title } : { id, status, title, hint };

const ENV_FIRST = 'Сначала исправьте переменные окружения (пункт выше)';

class TimeoutError extends Error {
  override readonly name = 'TimeoutError';
}

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

/** Error name and code only: messages may carry hosts, users or URLs with secrets. */
const errorTag = (error: unknown): string => {
  if (error instanceof TimeoutError) return 'нет ответа за отведённое время';
  if (!(error instanceof Error)) return 'неизвестная ошибка';
  const shape = error as { code?: unknown; errors?: unknown; cause?: unknown };
  // pg reports a refused connection as an AggregateError of per-address errors.
  const nested = Array.isArray(shape.errors) ? (shape.errors[0] as unknown) : shape.cause;
  const code = shape.code ?? (nested as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' || typeof code === 'number'
    ? `${error.name}, код ${code}`
    : error.name;
};

/** `KEY – reason` pairs from an EnvError, which lists keys and reasons only (never values). */
const envProblems = (error: EnvError): string[] =>
  error.message
    .split('\n')
    .map((line) => /^\s+- ([^:]+): (.*)$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => `${match[1]} – ${match[2]}`);

const isSet = (value: string | undefined): boolean => value !== undefined && value.trim() !== '';

function envChecks(env: EnvSource): Check[] {
  const out: Check[] = [];
  try {
    parseEnv(env);
    const notes = [
      isSet(env.APP_URL) ? 'APP_URL – задан явно' : 'APP_URL – из домена Vercel',
      isSet(env.TELEGRAM_WEBHOOK_SECRET)
        ? 'TELEGRAM_WEBHOOK_SECRET – задан явно'
        : 'TELEGRAM_WEBHOOK_SECRET – вычислен из токена бота',
      isSet(env.CRON_SECRET) ? 'CRON_SECRET – задан явно' : 'CRON_SECRET – вычислен из токена бота',
    ];
    out.push(check('env', 'ok', 'Переменные окружения заданы', notes.join('; ')));
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    const problems = envProblems(error);
    out.push(
      check(
        'env',
        'fail',
        'Не хватает переменных окружения или они неверны',
        `${problems.join('; ')}. Vercel → Settings → Environment Variables, затем Redeploy`,
      ),
    );
  }

  try {
    const policy = getAccessPolicy(env);
    if (policy.public) {
      out.push(check('env.access', 'ok', 'Бот открыт для всех (PODPISKA_PUBLIC=1)'));
    } else {
      const others = policy.allowed.size - 1;
      out.push(
        check(
          'env.access',
          'ok',
          others > 0
            ? `Частный экземпляр: владелец и ещё ${others} из ALLOWED_TELEGRAM_IDS`
            : 'Частный экземпляр: только владелец',
          'Добавить людей – ALLOWED_TELEGRAM_IDS через запятую; открыть всем – PODPISKA_PUBLIC=1',
        ),
      );
    }
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    out.push(
      check(
        'env.access',
        'fail',
        'Не задан владелец частного экземпляра',
        'OWNER_TELEGRAM_ID – ваш числовой id в Telegram (узнать у @userinfobot) или PODPISKA_PUBLIC=1, чтобы открыть бота всем',
      ),
    );
  }
  return out;
}

const MIGRATE_HINT =
  'Миграции применяются при production-деплое: сделайте Redeploy в Vercel (или локально pnpm db:migrate)';

async function dbChecks(deps: CheckDeps, timeoutMs: number): Promise<Check[]> {
  try {
    getDatabaseUrl({}, deps.env);
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    return [
      check(
        'db',
        'fail',
        'DATABASE_URL не задан или неверен',
        'Подключите Neon в Vercel → Storage',
      ),
    ];
  }
  let applied: number;
  try {
    applied = await withTimeout(deps.db().appliedMigrations(), timeoutMs);
  } catch (error) {
    return [
      check(
        'db',
        'fail',
        'База данных недоступна',
        `${errorTag(error)}. Проверьте DATABASE_URL и что база Neon не удалена`,
      ),
    ];
  }
  const expected = deps.expectedMigrations;
  const db = check('db', 'ok', 'База данных доступна');
  if (applied === expected) {
    return [db, check('db.migrations', 'ok', `Миграции применены: ${applied}/${expected}`)];
  }
  if (applied < expected) {
    return [
      db,
      check('db.migrations', 'fail', `Применено миграций: ${applied} из ${expected}`, MIGRATE_HINT),
    ];
  }
  return [
    db,
    check(
      'db.migrations',
      'warn',
      `В базе больше миграций, чем знает код: ${applied} из ${expected}`,
      'База новее кода: задеплойте последнюю версию',
    ),
  ];
}

const BOT_APPLY_HINT =
  'Нажмите «Настроить бота» (или pnpm selfhost:check --apply --expect-bot <имя бота>)';

function botStatusChecks(status: BotStatus): Check[] {
  const out: Check[] = [check('bot', 'ok', `Бот @${status.username} отвечает`)];
  const { webhook } = status;
  if (webhook.url === '') {
    out.push(check('bot.webhook', 'fail', 'Webhook не установлен', BOT_APPLY_HINT));
  } else if (!webhook.ok) {
    out.push(check('bot.webhook', 'fail', 'Webhook указывает на другой адрес', BOT_APPLY_HINT));
  } else if (webhook.lastErrorMessage !== null) {
    const when = webhook.lastErrorDate === null ? '' : ` (${webhook.lastErrorDate.toISOString()})`;
    out.push(
      check(
        'bot.webhook',
        'warn',
        `Telegram сообщает об ошибке webhook${when}: ${webhook.lastErrorMessage}`,
        `Если ошибка свежая – проверьте логи функции /api/bot в Vercel; ${BOT_APPLY_HINT.toLowerCase()}`,
      ),
    );
  } else {
    out.push(check('bot.webhook', 'ok', 'Webhook указывает на этот сайт'));
  }
  out.push(
    status.menuButton.ok
      ? check('bot.menu', 'ok', 'Кнопка меню открывает Mini App')
      : check('bot.menu', 'fail', 'Кнопка меню не открывает Mini App этого сайта', BOT_APPLY_HINT),
  );
  out.push(
    status.hasMainWebApp
      ? check('bot.main_app', 'ok', 'Main Mini App включена в BotFather')
      : check(
          'bot.main_app',
          'fail',
          'Не включена Main Mini App в BotFather – не будут работать ссылки “Поделиться”',
          'BotFather → /mybots → ваш бот → Bot Settings → Configure Mini App → Enable Mini App, адрес – адрес этого сайта',
        ),
  );
  return out;
}

async function botChecks(deps: CheckDeps, timeoutMs: number): Promise<Check[]> {
  let env;
  try {
    env = getBotEnv(deps.env);
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    return [check('bot', 'warn', 'Бот не проверен', ENV_FIRST)];
  }
  try {
    const status = await withTimeout(
      botStatus(deps.botApi(env.TELEGRAM_BOT_TOKEN), env.APP_URL),
      timeoutMs,
    );
    return botStatusChecks(status);
  } catch (error) {
    const code = (error as { error_code?: unknown }).error_code;
    if (code === 401 || code === 404) {
      return [
        check(
          'bot',
          'fail',
          'Telegram не принял токен бота',
          'Скопируйте токен заново в @BotFather → /mybots → API Token и обновите TELEGRAM_BOT_TOKEN',
        ),
      ];
    }
    return [check('bot', 'fail', 'Telegram API недоступен', errorTag(error))];
  }
}

const googleModels = z.object({
  models: z.array(z.object({ name: z.string() })),
  nextPageToken: z.string().optional(),
});
const dataModels = z.object({
  data: z.array(z.object({ id: z.string() })),
  has_more: z.boolean().optional(),
});

const BAD_KEY_HINT =
  'Проверьте ключ выбранного API в LLM_API_KEY (для Gemini также можно использовать GOOGLE_GENERATIVE_AI_API_KEY) и сделайте Redeploy';

function modelListRequest(config: LlmConfig): { url: string; headers: Record<string, string> } {
  const { provider, apiKey } = config;
  const baseURL = llmBaseURL(config);
  switch (provider) {
    case 'google':
      return {
        url: `${baseURL}/models?pageSize=1000`,
        headers: { 'x-goog-api-key': apiKey },
      };
    case 'anthropic':
      return {
        url: `${baseURL}/models`,
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      };
    case 'openai-compatible':
      return { url: `${baseURL}/models`, headers: { authorization: `Bearer ${apiKey}` } };
  }
}

function modelList(provider: LlmConfig['provider'], body: unknown) {
  if (provider === 'google') {
    const parsed = googleModels.safeParse(body);
    if (!parsed.success) return undefined;
    return {
      ids: new Set(parsed.data.models.map(({ name }) => name.replace(/^models\//, ''))),
      partial: Boolean(parsed.data.nextPageToken),
    };
  }
  const parsed = dataModels.safeParse(body);
  if (!parsed.success) return undefined;
  return {
    ids: new Set(parsed.data.data.map(({ id }) => id)),
    partial: parsed.data.has_more === true,
  };
}

async function llmChecks(deps: CheckDeps, timeoutMs: number): Promise<Check[]> {
  let config: LlmConfig;
  try {
    config = llmConfigFromEnv(getLlmEnv(deps.env));
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    return [
      check('llm', 'fail', 'Настройки LLM неполные или неверны', envProblems(error).join('\n')),
    ];
  }
  const customEndpoint = config.baseURL !== undefined;
  const { url, headers } = modelListRequest(config);
  let res: Response;
  try {
    res = await withTimeout(
      deps.fetch(url, {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      }),
      timeoutMs,
    );
  } catch (error) {
    return [check('llm', customEndpoint ? 'warn' : 'fail', 'API LLM недоступен', errorTag(error))];
  }

  // Google answers a malformed key with 400 API_KEY_INVALID, a revoked one with 401/403.
  if (
    res.status === 401 ||
    res.status === 403 ||
    (res.status === 400 && config.provider === 'google' && !customEndpoint)
  ) {
    return [check('llm', 'fail', 'Ключ LLM не принят', BAD_KEY_HINT)];
  }
  if (customEndpoint && (res.status === 404 || res.status === 405)) {
    return [
      check(
        'llm',
        'warn',
        'Не удалось получить список моделей LLM',
        'API не отдаёт список моделей. Ключ проверится при первой сборке выпуска',
      ),
    ];
  }
  if (res.status === 429) {
    return [
      check(
        'llm',
        'warn',
        'Ключ LLM упёрся в лимит запросов',
        'Подождите минуту; если повторяется – закончилась дневная квота бесплатного ключа',
      ),
    ];
  }
  if (!res.ok) {
    return [
      check('llm', customEndpoint ? 'warn' : 'fail', `LLM API ответил ошибкой HTTP ${res.status}`),
    ];
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const available = modelList(config.provider, body);
  if (available === undefined) {
    return [check('llm', 'warn', 'API вернул список моделей LLM в неизвестном формате')];
  }
  const wanted = [
    ['LLM_MODEL_FAST', config.models.fast],
    ['LLM_MODEL_SMART', config.models.smart],
  ] as const;
  const missing = wanted.filter(([, id]) => !available.ids.has(id));
  if (missing.length === 0) {
    return [check('llm', 'ok', 'Выбранные модели есть в списке LLM API')];
  }
  return [
    check(
      'llm',
      customEndpoint || available.partial ? 'warn' : 'fail',
      `Модели нет в списке LLM API: ${missing.map(([, id]) => id).join(', ')}`,
      `Проверьте ${missing.map(([key]) => key).join(', ')}`,
    ),
  ];
}

async function scheduleChecks(deps: CheckDeps, timeoutMs: number): Promise<Check[]> {
  try {
    getCronEnv(deps.env);
    getDatabaseUrl({}, deps.env);
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    return [check('schedule', 'warn', 'Расписание не проверено', ENV_FIRST)];
  }
  let overdue: number;
  try {
    const before = new Date(deps.now().getTime() - OVERDUE_MS);
    overdue = await withTimeout(deps.db().overdueSchedules(before), timeoutMs);
  } catch (error) {
    return [check('schedule', 'warn', 'Расписание не проверено: база недоступна', errorTag(error))];
  }
  if (overdue > 0) {
    return [
      check(
        'schedule',
        'warn',
        'Выпуски по расписанию опаздывают',
        `Выпусков по расписанию опаздывает больше чем на 2 часа: ${overdue}. Проверьте запуски podpiska-tick в Vercel → Schedules или настройки внешнего таймера`,
      ),
    ];
  }
  return [check('schedule', 'ok', 'Выпуски по расписанию не опаздывают')];
}

/**
 * Read-only health checklist of a deploy: env, database, bot, LLM key, schedule. Every
 * external call is injected; the LLM is only asked for its model list, never to generate.
 */
export async function runChecks(deps: CheckDeps): Promise<Check[]> {
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const sections = await Promise.all([
    Promise.resolve(envChecks(deps.env)),
    dbChecks(deps, timeoutMs),
    botChecks(deps, timeoutMs),
    llmChecks(deps, timeoutMs),
    scheduleChecks(deps, timeoutMs),
  ]);
  return sections.flat();
}
