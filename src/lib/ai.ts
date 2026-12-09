import type { RawRecipe } from './recipe';

/**
 * Fallback extraction with Chrome's built-in, on-device model (Prompt API / Gemini Nano).
 * Page text never leaves the device. Only usable from extension pages (e.g. the popup), not
 * from the service worker.
 */

type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface LanguageModelSession {
  prompt(
    input: string,
    options?: { responseConstraint?: object; signal?: AbortSignal },
  ): Promise<string>;
  destroy(): void;
  inputQuota?: number;
  contextWindow?: number;
}

interface LanguageModelStatic {
  availability(options?: object): Promise<Availability>;
  create(options?: object): Promise<LanguageModelSession>;
}

const IO = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

function api(): LanguageModelStatic | undefined {
  return (globalThis as { LanguageModel?: LanguageModelStatic }).LanguageModel;
}

export async function aiAvailability(): Promise<Availability> {
  const lm = api();
  if (!lm) return 'unavailable';
  try {
    return await lm.availability(IO);
  } catch {
    return 'unavailable';
  }
}

const SYSTEM_PROMPT = `You extract recipes from the text of a web page.
Rules:
- Copy ingredient lines and instruction steps faithfully, with their exact quantities. Never invent or guess.
- One ingredient per item. One instruction step per item, without step numbers.
- "tips" are the author's notes, tips, substitutions or storage advice about this recipe. Use [] if there are none.
- Leave out the author's name and bio, personal stories, ads, comments, reviews and nutrition facts.
- If the text contains no recipe, set isRecipe to false and use empty values.`;

export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isRecipe: { type: 'boolean' },
    title: { type: 'string' },
    yield: { type: 'string' },
    ingredients: { type: 'array', items: { type: 'string' } },
    instructions: { type: 'array', items: { type: 'string' } },
    tips: { type: 'array', items: { type: 'string' } },
  },
  required: ['isRecipe', 'title', 'yield', 'ingredients', 'instructions', 'tips'],
  additionalProperties: false,
} as const;

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];

/** Validate the model's JSON output. Null if it isn't a usable recipe. */
export function parseAiResponse(text: string): RawRecipe | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (data.isRecipe !== true) return null;
  const ingredients = strings(data.ingredients);
  const steps = strings(data.instructions).map((s) =>
    s.replace(/^\s*(?:step\s*)?\d+[.):]\s*/i, ''),
  );
  if (ingredients.length === 0 || steps.length === 0) return null;
  return {
    title: typeof data.title === 'string' ? data.title : undefined,
    yield: typeof data.yield === 'string' && data.yield.trim() ? data.yield : undefined,
    ingredients,
    instructions: [{ steps }],
    tips: strings(data.tips),
  };
}

/** Rough chars-per-token budget so the page text fits the session's context window. */
export function truncateForModel(text: string, tokenQuota: number): string {
  const compact = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
  const maxChars = Math.max(2000, (tokenQuota - 1500) * 3);
  return compact.length > maxChars ? compact.slice(0, maxChars) : compact;
}

/** Chrome's on-device model can't run here, even if availability() suggested it could. */
export class AiUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("Chrome's on-device AI can't run on this device.", { cause });
    this.name = 'AiUnavailableError';
  }
}

export async function extractWithAi(
  pageText: string,
  opts: { onDownloadProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<RawRecipe | null> {
  const lm = api();
  if (!lm) throw new AiUnavailableError();
  let session: LanguageModelSession;
  try {
    session = await lm.create({
      ...IO,
      initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
      signal: opts.signal,
      monitor(m: EventTarget) {
        m.addEventListener('downloadprogress', (e) =>
          opts.onDownloadProgress?.((e as ProgressEvent).loaded),
        );
      },
    });
  } catch (err) {
    // e.g. NotSupportedError "The device is unable to create a session to run the model",
    // which Chrome can throw even after availability() reported the model as usable.
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new AiUnavailableError(err);
  }
  try {
    const quota = session.contextWindow ?? session.inputQuota ?? 6000;
    const input = `Web page text:\n\n${truncateForModel(pageText, quota)}`;
    const output = await session.prompt(input, {
      responseConstraint: RESPONSE_SCHEMA,
      signal: opts.signal,
    });
    return parseAiResponse(output);
  } finally {
    session.destroy();
  }
}
