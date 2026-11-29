import type { LLMConfig } from '@/types';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

const PROVIDER_DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-4o',
  anthropic: 'claude-sonnet-4-5',
  gemini: 'gemini-2.0-flash',
  openrouter: 'openai/gpt-4o',
  // FreeLLMAPI virtual models: `auto` lets the router rank its catalog by
  // speed/capability/reliability and fail over automatically; `fusion` fans
  // the prompt out to a panel and synthesizes one answer.
  freellmapi: 'auto',
};

export function defaultModelFor(provider: string): string {
  return PROVIDER_DEFAULT_MODELS[provider] ?? 'gpt-4o';
}

/** Default base URLs for providers whose endpoint is fixed/self-hosted.
    FreeLLMAPI is a local router speaking the OpenAI wire format at :3001. */
const PROVIDER_DEFAULT_BASE_URL: Record<string, string> = {
  freellmapi: 'http://localhost:3001/v1',
};

export function defaultBaseUrlFor(provider: string): string | undefined {
  return PROVIDER_DEFAULT_BASE_URL[provider];
}

export const PROVIDER_LABEL: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic Claude',
  gemini: 'Google Gemini',
  openrouter: 'OpenRouter',
  freellmapi: 'FreeLLMAPI (local router)',
  demo: 'Demo (offline)',
};

class LLMHttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body: string,
  ) {
    super(message);
  }
}

async function readErrorBody(res: Response): Promise<string> {
  try {
    const text = await res.text();
    return text.slice(0, 800);
  } catch {
    return '';
  }
}

function openAiEndpoint(cfg: LLMConfig): string {
  const base = cfg.baseUrl?.trim() || PROVIDER_DEFAULT_BASE_URL[cfg.provider] || 'https://api.openai.com/v1';
  return `${base.replace(/\/+$/, '')}/chat/completions`;
}

/** List model ids exposed by an OpenAI-compatible `/models` endpoint. */
export async function listRemoteModels(cfg: LLMConfig): Promise<string[]> {
  const base = (cfg.baseUrl?.trim() || PROVIDER_DEFAULT_BASE_URL[cfg.provider] || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const res = await fetch(`${base}/models`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${cfg.apiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const bodyText = await readErrorBody(res);
    throw new LLMHttpError(`Model list request failed (${res.status})`, res.status, bodyText);
  }
  const data = await res.json();
  const ids: unknown = data?.data;
  if (!Array.isArray(ids)) return [];
  return ids
    .map((m) => (m && typeof m === 'object' ? (m as { id?: unknown }).id : undefined))
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .sort((a, b) => a.localeCompare(b));
}

async function callOpenAiCompatible(
  cfg: LLMConfig,
  messages: ChatMessage[],
  opts: ChatOptions,
): Promise<string> {
  const isOpenRouter = cfg.provider === 'openrouter';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://github.com/genAi44/rem-short';
    headers['X-Title'] = 'REM//SHORT — AI YouTube Shorts Generator';
  }
  const body: Record<string, unknown> = {
    model: cfg.model || defaultModelFor(cfg.provider),
    messages,
    temperature: opts.temperature ?? 0.9,
    max_tokens: opts.maxTokens ?? 2400,
  };
  if (opts.json) body.response_format = { type: 'json_object' };

  const res = await fetch(openAiEndpoint(cfg), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: opts.signal ?? AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const bodyText = await readErrorBody(res);
    throw new LLMHttpError(`LLM request failed (${res.status})`, res.status, bodyText);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('LLM returned an empty completion');
  }
  return content;
}

async function callAnthropic(
  cfg: LLMConfig,
  messages: ChatMessage[],
  opts: ChatOptions,
): Promise<string> {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const rest = messages.filter((m) => m.role !== 'system');
  const body: Record<string, unknown> = {
    model: cfg.model || defaultModelFor('anthropic'),
    max_tokens: opts.maxTokens ?? 2400,
    temperature: opts.temperature ?? 0.9,
    messages: rest.map((m) => ({ role: m.role, content: m.content })),
  };
  if (system) body.system = system;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal: opts.signal ?? AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const bodyText = await readErrorBody(res);
    throw new LLMHttpError(`Anthropic request failed (${res.status})`, res.status, bodyText);
  }
  const data = await res.json();
  const text = (data?.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('');
  if (!text) throw new Error('Anthropic returned an empty completion');
  return text;
}

async function callGemini(
  cfg: LLMConfig,
  messages: ChatMessage[],
  opts: ChatOptions,
): Promise<string> {
  const model = cfg.model || defaultModelFor('gemini');
  const base = (cfg.baseUrl?.trim() || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const url = `${base}/models/${model}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const generationConfig: Record<string, unknown> = {
    temperature: opts.temperature ?? 0.9,
    maxOutputTokens: opts.maxTokens ?? 2400,
  };
  if (opts.json) generationConfig.responseMimeType = 'application/json';

  const body: Record<string, unknown> = { contents, generationConfig };
  if (system) body.system_instruction = { parts: [{ text: system }] };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: opts.signal ?? AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const bodyText = await readErrorBody(res);
    throw new LLMHttpError(`Gemini request failed (${res.status})`, res.status, bodyText);
  }
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p: { text?: string }) => p.text ?? '')
    .join('');
  if (!text) {
    const reason = data?.candidates?.[0]?.finishReason ?? data?.promptFeedback?.blockReason;
    throw new Error(`Gemini returned an empty completion${reason ? ` (${reason})` : ''}`);
  }
  return text;
}

/** Unified chat entry point used by every agent. */
export async function chatCompletion(
  cfg: LLMConfig,
  messages: ChatMessage[],
  opts: ChatOptions = {},
): Promise<string> {
  switch (cfg.provider) {
    case 'openai':
    case 'openrouter':
    case 'freellmapi':
      return callOpenAiCompatible(cfg, messages, opts);
    case 'anthropic':
      return callAnthropic(cfg, messages, opts);
    case 'gemini':
      return callGemini(cfg, messages, opts);
    case 'demo':
      throw new Error('Demo provider is handled locally by the demo generator, not via HTTP');
    default:
      throw new Error(`Unknown LLM provider: ${cfg.provider as string}`);
  }
}

/** Lightweight connectivity check with a tiny payload. */
export async function testLlmConnection(cfg: LLMConfig): Promise<{ ok: boolean; message: string }> {
  if (cfg.provider === 'demo') {
    return { ok: true, message: 'Demo provider works offline — no key required.' };
  }
  if (!cfg.apiKey?.trim()) {
    const hint =
      cfg.provider === 'freellmapi'
        ? 'API key is empty. Paste your unified freellmapi-… key from the FreeLLMAPI Keys page (default http://localhost:3001), or switch to the Demo provider.'
        : 'API key is empty. Paste your key (or switch to the Demo provider).';
    return { ok: false, message: hint };
  }
  try {
    const answer = await chatCompletion(
      cfg,
      [
        { role: 'system', content: 'You are a connectivity probe.' },
        { role: 'user', content: 'Reply with the single word: pong' },
      ],
      { maxTokens: 8, temperature: 0 },
    );
    return { ok: true, message: `Connected — model responded "${answer.trim().slice(0, 40)}"` };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const body = err instanceof LLMHttpError ? ` · ${err.body.slice(0, 200)}` : '';
    return { ok: false, message: `${message}${body}` };
  }
}
