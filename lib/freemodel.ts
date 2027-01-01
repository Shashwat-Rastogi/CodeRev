export const FREEMODEL_BASE_URL = process.env.FREEMODEL_BASE_URL || 'https://api.freemodel.dev/v1';
export const FREEMODEL_API_KEY = process.env.FREEMODEL_API_KEY || '';
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
export const GEMINI_THINKING_LEVEL = process.env.GEMINI_THINKING_LEVEL || 'minimal';
export /** Timers can fire a moment before the clock reaches the deadline, so a sliver of time left counts as none. */
const MIN_ATTEMPT_MS = 5;
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 30_000);

function getFreeModelApiKeys(): string[] {
  return [
    process.env.FREEMODEL_API_KEY,
    process.env.FREEMODEL_API_KEY_2,
    process.env.FREEMODEL_API_KEY_3,
  ].filter((key, index, keys): key is string => Boolean(key?.trim()) && keys.indexOf(key) === index);
}

function getGeminiApiKeys(): string[] {
  return [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
  ].filter((key, index, keys): key is string => Boolean(key?.trim()) && keys.indexOf(key) === index);
}

export function hasFreeModelProvider(): boolean {
  return getFreeModelApiKeys().length > 0;
}

export function hasGeminiProvider(): boolean {
  return getGeminiApiKeys().length > 0;
}

export const MODELS = {
  FAST: process.env.FREEMODEL_FAST_MODEL || '',
  COMPLEX: process.env.FREEMODEL_COMPLEX_MODEL || '',
} as const;

export interface FreeModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface FreeModelOptions {
  model?: string;
  messages?: FreeModelMessage[];
  systemInstruction?: string;
  userInstruction?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  fallbackText?: string;
  fallbackJson?: unknown;
  /** Ask the provider for JSON only, without prose or code fences around it. */
  jsonOnly?: boolean;
}

export async function callFreeModelTextWithMeta(
  options: FreeModelOptions,
): Promise<{ text: string; isFallback: boolean }> {
  const model = options.model || MODELS.FAST;
  const temperature = options.temperature ?? 0.7;
  const max_tokens = options.maxTokens ?? 2048;

  const fallbackString =
    options.fallbackText !== undefined
      ? options.fallbackText
      : options.fallbackJson !== undefined
      ? JSON.stringify(options.fallbackJson)
      : undefined;

  let messages: FreeModelMessage[] = [];
  if (options.messages && options.messages.length > 0) {
    messages = [...options.messages];
    if (options.systemInstruction && !messages.some((m) => m.role === 'system')) {
      messages.unshift({ role: 'system', content: options.systemInstruction });
    }
  } else {
    if (options.systemInstruction) {
      messages.push({ role: 'system', content: options.systemInstruction });
    }
    if (options.userInstruction) {
      messages.push({ role: 'user', content: options.userInstruction });
    }
  }

  const apiKeys = getFreeModelApiKeys();
  let lastError: Error | null = null;
  const requestDeadline = options.timeoutMs === undefined
    ? null
    : Date.now() + Math.max(1, options.timeoutMs);

  try {
    const geminiText = await callGeminiText(messages, {
      temperature,
      maxTokens: max_tokens,
      timeoutMs: requestDeadline === null ? GEMINI_TIMEOUT_MS : Math.max(1, requestDeadline - Date.now()),
      jsonOnly: options.jsonOnly,
    });
    if (geminiText) return { text: geminiText, isFallback: false };
  } catch (error: unknown) {
    lastError = error instanceof Error ? error : new Error('Gemini provider request failed.');
    console.warn('[Gemini provider unavailable] trying FreeModel providers.');
  }

  for (const [index, apiKey] of apiKeys.entries()) {
    try {
      const remainingTimeout = requestDeadline === null
        ? 5000
        : requestDeadline - Date.now();
      if (remainingTimeout < MIN_ATTEMPT_MS) {
        lastError = new Error('FreeModel provider request timed out.');
        break;
      }

      const response = await fetch(`${FREEMODEL_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(remainingTimeout),
        body: JSON.stringify({
          ...(model ? { model } : {}),
          messages,
          temperature,
          max_tokens,
        }),
      });

      if (!response.ok) {
        const errText = (await response.text()).slice(0, 500);
        lastError = new Error(`FreeModel API request failed with status ${response.status}: ${errText}`);
        console.warn(`[FreeModel API Error ${response.status}] provider ${index + 1}/${apiKeys.length}; trying next provider.`);
        continue;
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content || '';
      if (content) return { text: content, isFallback: false };

      lastError = new Error('FreeModel API returned an empty response.');
      console.warn(`[FreeModel API Empty Response] provider ${index + 1}/${apiKeys.length}; trying next provider.`);
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error('FreeModel provider request failed.');
      console.warn(`[FreeModel API Unavailable] provider ${index + 1}/${apiKeys.length}; trying next provider.`);
    }
  }

  if (fallbackString !== undefined) {
    return { text: fallbackString, isFallback: true };
  }
  if (apiKeys.length === 0 && !hasGeminiProvider()) {
    throw new Error('FREEMODEL_API_KEY is not configured');
  }
  throw lastError || new Error('All configured FreeModel and Gemini providers failed.');
}

export async function callFreeModelText(options: FreeModelOptions): Promise<string> {
  const result = await callFreeModelTextWithMeta(options);
  return result.text;
}

async function callGeminiText(
  messages: FreeModelMessage[],
  options: { temperature: number; maxTokens: number; timeoutMs: number; jsonOnly?: boolean },
): Promise<string> {
  const apiKeys = getGeminiApiKeys();
  if (apiKeys.length === 0) return '';

  const systemMessage = messages.find((message) => message.role === 'system');
  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));
  let lastError: Error | null = null;
  const deadline = Date.now() + Math.max(1, options.timeoutMs);

  for (const [index, apiKey] of apiKeys.entries()) {
    const remaining = deadline - Date.now();
    if (remaining < MIN_ATTEMPT_MS) break;
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(remaining),
        body: JSON.stringify({
          ...(systemMessage ? { systemInstruction: { parts: [{ text: systemMessage.content }] } } : {}),
          contents,
          generationConfig: {
            temperature: options.temperature,
            maxOutputTokens: options.maxTokens,
            ...(options.jsonOnly ? { responseMimeType: 'application/json' } : {}),
            thinkingConfig: { thinkingLevel: GEMINI_THINKING_LEVEL },
          },
        }),
      });
      if (!response.ok) {
        lastError = new Error(`Gemini API request failed with status ${response.status}`);
        console.warn(`[Gemini API Error ${response.status}] provider ${index + 1}/${apiKeys.length}; trying next provider.`);
        continue;
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: unknown }) => typeof part.text === 'string' ? part.text : '')
        .join('')
        .trim();
      if (text) return text;
      lastError = new Error('Gemini API returned an empty response.');
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error('Gemini provider request failed.');
      console.warn(`[Gemini API unavailable] provider ${index + 1}/${apiKeys.length}; trying next provider.`);
    }
  }

  throw lastError || new Error('All configured Gemini providers failed.');
}

/** Reads the JSON in a model's reply, also when it put words or a code fence around it. */
export function parseModelJson(text: string): unknown {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(clean);
  } catch (error: unknown) {
    const start = clean.search(/[[{]/);
    const end = start < 0 ? -1 : clean.lastIndexOf(clean[start] === '{' ? '}' : ']');
    if (end <= start) throw error;
    return JSON.parse(clean.slice(start, end + 1));
  }
}

export async function callFreeModelJSONWithMeta<T = unknown>(
  options: FreeModelOptions,
): Promise<{ data: T; isFallback: boolean }> {
  const { text, isFallback } = await callFreeModelTextWithMeta({ ...options, jsonOnly: true });

  try {
    return { data: parseModelJson(text) as T, isFallback };
  } catch (parseError: unknown) {
    const message = parseError instanceof Error ? parseError.message : String(parseError);
    console.error('[FreeModel JSON Parse Error]:', parseError, 'Raw response text:', text);
    if (options.fallbackJson !== undefined) {
      return { data: options.fallbackJson as T, isFallback: true };
    }
    throw new Error(`Failed to parse FreeModel JSON response: ${message}`);
  }
}

export async function callFreeModelJSON<T = unknown>(options: FreeModelOptions): Promise<T> {
  const result = await callFreeModelJSONWithMeta<T>(options);
  return result.data;
}

/**
 * Alias export for callFreeModel
 */
export const callFreeModel = callFreeModelText;
