import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import {
  wrapLanguageModel,
  type generateText,
  type LanguageModel,
  type LanguageModelMiddleware,
} from 'ai';

import { llmBaseURL, type LlmConfig } from './config';
import { rateLimitMiddleware } from './retry';

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]['providerOptions']>;

/** A model plus the call settings every caller of that stage must use. */
export interface LlmStage {
  model: LanguageModel;
  id: string;
  providerOptions: ProviderOptions;
  maxOutputTokens?: number;
}

export interface Llm {
  fast: LlmStage;
  smart: LlmStage;
  /** Max digest calls in flight (LLM_CONCURRENCY); the pipeline defaults it when absent. */
  concurrency?: number;
}

// thinkingBudget: 0 is rejected (HTTP 400) by gemini-3.5-flash-lite behind ProxyAPI;
// a thinking level keeps latency and cost low on every Gemini 3+ model.
const googleOptions: GoogleLanguageModelOptions = { thinkingConfig: { thinkingLevel: 'low' } };

// Gemini counts thinking tokens against maxOutputTokens. ProxyAPI reserves balance for the
// full max up front, so both stages set an explicit cap no larger than needed:
// a channel-day digest is ~1-3k tokens, a whole issue ~6-10k.
const FAST_MAX_OUTPUT_TOKENS = 8_000;
const SMART_MAX_OUTPUT_TOKENS = 12_000;

export interface CreateLlmOptions {
  /** Test seam: replaces the HTTP client. */
  fetch?: typeof fetch;
}

const promptJsonSchema: LanguageModelMiddleware = {
  specificationVersion: 'v4',
  transformParams: async ({ params }) => {
    const format = params.responseFormat;
    if (format?.type !== 'json' || format.schema === undefined) return params;
    const schemaInstruction = `Return a JSON object matching this JSON Schema: ${JSON.stringify(format.schema)}`;
    const first = params.prompt[0];
    const prompt = [...params.prompt];
    if (first?.role === 'system') {
      prompt[0] = { role: 'system', content: `${first.content}\n\n${schemaInstruction}` };
    } else {
      prompt.unshift({ role: 'system', content: schemaInstruction });
    }
    return { ...params, responseFormat: { type: 'json' }, prompt };
  },
};

function providerModel(config: LlmConfig, options: CreateLlmOptions) {
  const credentials: { apiKey: string; fetch: typeof fetch } = {
    // Always explicit: the provider must never fall back to process.env.
    apiKey: config.apiKey,
    fetch: (input, init) => (options.fetch ?? fetch)(input, { ...init, redirect: 'error' }),
  };
  if (config.provider === 'openai-compatible') {
    const host = new URL(config.baseURL).hostname;
    const compatible = createOpenAICompatible({
      ...credentials,
      name: 'openai-compatible',
      baseURL: config.baseURL,
      supportsStructuredOutputs: config.jsonMode === 'schema',
      transformRequestBody: (body) => {
        if (host === 'api.deepseek.com') {
          return { ...body, thinking: { type: 'disabled' } };
        }
        if (host === 'api.openai.com') {
          const { max_tokens, ...rest } = body;
          return { ...rest, max_completion_tokens: max_tokens };
        }
        return body;
      },
    });
    return compatible.chatModel;
  }
  const nativeOptions = { ...credentials, baseURL: llmBaseURL(config) };
  return config.provider === 'google'
    ? createGoogleGenerativeAI(nativeOptions)
    : createAnthropic(nativeOptions);
}

export function createLlm(config: LlmConfig, options: CreateLlmOptions = {}): Llm {
  const provider = providerModel(config, options);
  const providerOptions = config.provider === 'google' ? { google: googleOptions } : {};
  // 429 is retried by withRateLimitRetry only (see retry.ts), never by the SDK as well.
  const middleware = [rateLimitMiddleware];
  if (config.provider === 'openai-compatible' && config.jsonMode === 'object') {
    middleware.unshift(promptJsonSchema);
  }
  const stage = (id: string, maxOutputTokens: number): LlmStage => ({
    model: wrapLanguageModel({ model: provider(id), middleware }),
    id,
    providerOptions,
    maxOutputTokens,
  });
  return {
    ...(config.concurrency === undefined ? {} : { concurrency: config.concurrency }),
    fast: stage(config.models.fast, FAST_MAX_OUTPUT_TOKENS),
    smart: stage(config.models.smart, SMART_MAX_OUTPUT_TOKENS),
  };
}
