import { findHeuristicRecipe } from './heuristic';
import { findJsonLdRecipe } from './jsonld';
import { findMicrodataRecipe } from './microdata';
import { buildRecipe, type ExtractionMethod, type RawRecipe, type Recipe } from './recipe';
import { findTips } from './tips';

function fallbackTitle(doc: Document): string | undefined {
  return (
    (doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ??
      doc.querySelector('h1')?.textContent ??
      doc.title) ||
    undefined
  );
}

/**
 * Extract a recipe without AI. schema.org data (JSON-LD, then microdata) comes first. If it's
 * missing or incomplete (some sites publish a Recipe with empty ingredient/instruction lists),
 * the gaps are filled from the page layout, keeping the schema.org title, times and yield.
 * Null if nothing recipe-like is found.
 */
export function extractRecipe(doc: Document, sourceUrl: string): Recipe | null {
  const opts = { sourceUrl, fallbackTitle: fallbackTitle(doc), extraTips: findTips(doc) };

  let partial: { raw: RawRecipe; method: ExtractionMethod } | undefined;
  const extractors: [ExtractionMethod, (d: Document) => RawRecipe | null][] = [
    ['json-ld', findJsonLdRecipe],
    ['microdata', findMicrodataRecipe],
  ];
  for (const [method, extract] of extractors) {
    const raw = extract(doc);
    if (!raw) continue;
    if (raw.ingredients.length && raw.instructions.length) {
      const recipe = buildRecipe(raw, { ...opts, extractedBy: method });
      if (recipe) return recipe;
    }
    partial ??= { raw, method };
  }

  const layout = findHeuristicRecipe(doc);
  if (layout) {
    const base = partial?.raw ?? { ingredients: [], instructions: [], tips: [] };
    const merged: RawRecipe = {
      ...base,
      ingredients: base.ingredients.length ? base.ingredients : layout.ingredients,
      instructions: base.instructions.length ? base.instructions : layout.instructions,
    };
    const recipe = buildRecipe(merged, { ...opts, extractedBy: 'page-layout' });
    if (recipe) return recipe;
  }

  // Partial schema.org data with only ingredients or only steps is still better than nothing.
  return partial ? buildRecipe(partial.raw, { ...opts, extractedBy: partial.method }) : null;
}

export { fallbackTitle };
