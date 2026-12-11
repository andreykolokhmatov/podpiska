import {
  parsePrivacyContact,
  resolveLlmProviderPreset,
  type EnvSource,
  type PrivacyContact,
} from './env';

export type { PrivacyContact };

const GOOGLE_API_HOST = 'generativelanguage.googleapis.com';

export type PrivacyLlmRoute =
  | { kind: 'direct' }
  | { kind: 'proxy'; host: string | null }
  | { kind: 'external'; host: string | null };

export interface PrivacyInfo {
  /** null: no PRIVACY_CONTACT (or an invalid one); the page names the instance's bot instead. */
  contact: PrivacyContact | null;
  llm: PrivacyLlmRoute;
}

/**
 * Server only: what the /privacy page states about this instance. Never throws; an invalid
 * value is logged (key name only) and shown as unknown rather than breaking the page.
 */
export function getPrivacyInfo(source: EnvSource = process.env): PrivacyInfo {
  const rawContact = source.PRIVACY_CONTACT?.trim();
  let contact: PrivacyContact | null = null;
  if (rawContact !== undefined && rawContact !== '') {
    contact = parsePrivacyContact(rawContact);
    if (contact === null) console.error('[privacy] PRIVACY_CONTACT is invalid; contact hidden');
  }

  const llmSource = resolveLlmProviderPreset(source);
  const provider = llmSource.LLM_PROVIDER?.trim() || 'google';
  const rawBase = llmSource.LLM_BASE_URL?.trim();
  let host: string | null = null;
  if (rawBase) {
    try {
      const url = new URL(rawBase);
      if (url.protocol === 'https:' || url.protocol === 'http:') host = url.hostname;
    } catch {
      // Only a valid HTTP(S) hostname belongs on the public page.
    }
    if (host === null) console.error('[privacy] LLM_BASE_URL is invalid');
  }

  let llm: PrivacyLlmRoute;
  if (provider === 'google') {
    llm = !rawBase || host === GOOGLE_API_HOST ? { kind: 'direct' } : { kind: 'proxy', host };
  } else {
    llm = {
      kind: 'external',
      host: host ?? (!rawBase && provider === 'anthropic' ? 'api.anthropic.com' : null),
    };
  }
  return { contact, llm };
}
