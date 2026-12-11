import type { LlmEnv } from '@/lib/env';

export const GOOGLE_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const ANTHROPIC_API_BASE = 'https://api.anthropic.com/v1';

/** Everything needed to reach the LLM. Contains a secret: never log it. */
interface LlmSettings {
  apiKey: string;
  models: { fast: string; smart: string };
  /** Max parallel digest calls of one build. */
  concurrency?: number;
}

export type LlmConfig = LlmSettings &
  (
    | { provider: 'google' | 'anthropic'; baseURL?: string }
    | { provider: 'openai-compatible'; baseURL: string; jsonMode: 'schema' | 'object' }
  );

export function llmBaseURL(config: LlmConfig): string {
  if (config.provider === 'openai-compatible') return config.baseURL;
  if (config.provider === 'google') return config.baseURL ?? GOOGLE_API_BASE;
  if (config.baseURL === 'https://api.anthropic.com') return ANTHROPIC_API_BASE;
  return config.baseURL ?? ANTHROPIC_API_BASE;
}

export function llmConfigFromEnv(env: LlmEnv): LlmConfig {
  const provider = env.LLM_PROVIDER;
  const apiKey =
    env.LLM_API_KEY ?? (provider === 'google' ? env.GOOGLE_GENERATIVE_AI_API_KEY : undefined);
  if (apiKey === undefined) {
    const key =
      provider === 'google' ? 'GOOGLE_GENERATIVE_AI_API_KEY or LLM_API_KEY' : 'LLM_API_KEY';
    throw new Error(`${key} is required when LLM_PROVIDER=${provider}`);
  }
  const settings = {
    apiKey,
    models: { fast: env.LLM_MODEL_FAST, smart: env.LLM_MODEL_SMART },
    concurrency: env.LLM_CONCURRENCY,
  };
  const baseURL = env.LLM_BASE_URL;
  if (provider === 'openai-compatible') {
    if (baseURL === undefined)
      throw new Error('LLM_BASE_URL is required for OpenAI-compatible APIs');
    return { ...settings, provider, baseURL, jsonMode: env.LLM_OPENAI_JSON_MODE ?? 'schema' };
  }
  return { ...settings, provider, ...(baseURL === undefined ? {} : { baseURL }) };
}
