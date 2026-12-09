import { formatDuration } from './duration';
import { parseIngredient, type Ingredient } from './ingredients';
import { cleanText } from './text';

export type { Ingredient };

export interface InstructionSection {
  name?: string;
  steps: string[];
}

/** json-ld/microdata: schema.org data; page-layout: headings and lists; ai: on-device model. */
export type ExtractionMethod = 'json-ld' | 'microdata' | 'page-layout' | 'ai';

/** The normalized recipe that gets rendered into a Google Doc. */
export interface Recipe {
  title: string;
  sourceUrl: string;
  yield?: string;
  times: { prep?: string; cook?: string; total?: string };
  ingredients: Ingredient[];
  instructions: InstructionSection[];
  tips: string[];
  extractedBy: ExtractionMethod;
}

/** What an extractor produces before normalization. Strings may still contain HTML/entities. */
export interface RawRecipe {
  title?: string;
  yield?: string;
  prepTime?: string;
  cookTime?: string;
  totalTime?: string;
  ingredients: string[];
  instructions: InstructionSection[];
  tips: string[];
}

const MAX_TIPS = 20;

export function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase().replace(/\W+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** Normalize a raw extraction. Returns null if there is nothing recipe-like in it. */
export function buildRecipe(
  raw: RawRecipe,
  opts: {
    sourceUrl: string;
    fallbackTitle?: string;
    extractedBy: ExtractionMethod;
    extraTips?: string[];
  },
): Recipe | null {
  const ingredients = dedupeKeepOrder(raw.ingredients.map(cleanText).filter(Boolean)).map(
    parseIngredient,
  );
  const instructions = raw.instructions
    .map((s) => ({
      name: s.name ? cleanText(s.name) || undefined : undefined,
      steps: s.steps.map(cleanText).filter(Boolean),
    }))
    .filter((s) => s.steps.length > 0);

  if (ingredients.length === 0 && instructions.length === 0) return null;

  const tips = dedupe(
    [...raw.tips, ...(opts.extraTips ?? [])].map(cleanText).filter(Boolean),
  ).slice(0, MAX_TIPS);

  const times = {
    prep: formatDuration(raw.prepTime),
    cook: formatDuration(raw.cookTime),
    total: formatDuration(raw.totalTime),
  };

  return {
    title: cleanText(raw.title ?? '') || cleanText(opts.fallbackTitle ?? '') || 'Untitled recipe',
    sourceUrl: opts.sourceUrl,
    yield: raw.yield ? cleanText(raw.yield) || undefined : undefined,
    times,
    ingredients,
    instructions,
    tips,
    extractedBy: opts.extractedBy,
  };
}

/** Exact-duplicate removal only: ingredient lists can legitimately repeat similar lines. */
function dedupeKeepOrder(items: string[]): string[] {
  return [...new Set(items)];
}
