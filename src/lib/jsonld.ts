import type { InstructionSection, RawRecipe } from './recipe';
import { cleanText } from './text';

type Json = unknown;
type JsonObject = Record<string, Json>;

const isObject = (v: Json): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function hasType(node: JsonObject, type: string): boolean {
  const t = node['@type'];
  const types = Array.isArray(t) ? t : [t];
  // Types can be bare ("Recipe"), prefixed ("schema:Recipe") or full IRIs.
  return types.some((x) => typeof x === 'string' && x.replace(/^.*[/:#]/, '') === type);
}

function parseJson(text: string): Json | undefined {
  try {
    return JSON.parse(text);
  } catch {
    // Some sites emit raw control characters (literal newlines) inside strings.
    try {
      return JSON.parse(escapeControlCharsInStrings(text));
    } catch {
      return undefined;
    }
  }
}

/** Escape raw control characters that appear inside JSON string literals, keeping line breaks. */
function escapeControlCharsInStrings(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
    } else if (escaped) {
      escaped = false;
      out += ch;
    } else if (ch === '\\') {
      escaped = true;
      out += ch;
    } else if (ch === '"') {
      inString = false;
      out += ch;
    } else if (ch === '\n') out += '\\n';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\t') out += '\\t';
    else if (ch < ' ') out += ' ';
    else out += ch;
  }
  return out;
}

function findRecipeNode(data: Json, depth = 0): JsonObject | undefined {
  if (depth > 8 || data == null) return undefined;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  if (!isObject(data)) return undefined;
  if (hasType(data, 'Recipe')) return data;
  for (const key of [
    '@graph',
    'mainEntity',
    'mainEntityOfPage',
    'about',
    'hasPart',
    'itemListElement',
    'item',
  ]) {
    const found = findRecipeNode(data[key], depth + 1);
    if (found) return found;
  }
  return undefined;
}

function asString(v: Json): string | undefined {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return asString(v[0]);
  if (isObject(v)) return asString(v['@value'] ?? v.name ?? v.text);
  return undefined;
}

function pickYield(v: Json): string | undefined {
  const values = (Array.isArray(v) ? v : [v]).map(asString).filter((s): s is string => !!s?.trim());
  // Sites often give ["4", "4 servings"]; prefer the descriptive one.
  return values.find((s) => /\D/.test(s.trim())) ?? values[0];
}

/** A single string may hold several steps as an HTML list or newline-separated lines. */
function splitStepString(s: string): string[] {
  if (/<li[\s>]/i.test(s)) {
    const doc = new DOMParser().parseFromString(s, 'text/html');
    return [...doc.querySelectorAll('li')].map((li) => cleanText(li.innerHTML)).filter(Boolean);
  }
  return s
    .split(/\r?\n+|<br\s*\/?>|<\/p>\s*<p[^>]*>/i)
    .map(cleanText)
    .filter(Boolean);
}

function mapInstructions(value: Json, tips: string[]): InstructionSection[] {
  const sections: InstructionSection[] = [];
  let loose: string[] = [];
  const flushLoose = () => {
    if (loose.length) sections.push({ steps: loose });
    loose = [];
  };

  const stepText = (node: Json, into: string[], depth = 0): void => {
    if (depth > 6 || node == null) return;
    if (typeof node === 'string') {
      into.push(...splitStepString(node));
    } else if (Array.isArray(node)) {
      node.forEach((n) => stepText(n, into, depth + 1));
    } else if (isObject(node)) {
      if (hasType(node, 'HowToTip')) {
        const t = asString(node.text ?? node.name);
        if (t) tips.push(t);
      } else if (hasType(node, 'HowToSection') || (node.itemListElement && !node.text)) {
        stepText(node.itemListElement, into, depth + 1);
      } else {
        const t = asString(node.text) ?? asString(node.name);
        if (t) into.push(...splitStepString(t));
        // HowToStep may itself contain HowToDirection/HowToTip children.
        if (Array.isArray(node.itemListElement)) stepText(node.itemListElement, into, depth + 1);
      }
    }
  };

  const top = Array.isArray(value) ? value : [value];
  for (const item of top) {
    if (isObject(item) && hasType(item, 'HowToSection')) {
      flushLoose();
      const steps: string[] = [];
      stepText(item.itemListElement, steps);
      sections.push({ name: asString(item.name), steps });
    } else {
      stepText(item, loose);
    }
  }
  flushLoose();
  return sections;
}

export function mapJsonLdRecipe(node: JsonObject): RawRecipe {
  const tips: string[] = [];
  const rawIngredients = node.recipeIngredient ?? node.ingredients;
  const ingredients = (Array.isArray(rawIngredients) ? rawIngredients : [rawIngredients])
    .map(asString)
    .filter((s): s is string => !!s);
  return {
    title: asString(node.name) ?? asString(node.headline),
    yield: pickYield(node.recipeYield ?? node.yield),
    prepTime: asString(node.prepTime),
    cookTime: asString(node.cookTime),
    totalTime: asString(node.totalTime),
    ingredients,
    instructions: mapInstructions(node.recipeInstructions, tips),
    tips,
  };
}

/** Find the first schema.org Recipe in the page's JSON-LD blocks. */
export function findJsonLdRecipe(doc: Document): RawRecipe | null {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    const data = parseJson(script.textContent ?? '');
    const node = findRecipeNode(data);
    if (node) return mapJsonLdRecipe(node);
  }
  return null;
}
