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

/** Extract a recipe from structured data (JSON-LD, then microdata). Null if none is found. */
export function extractStructured(doc: Document, sourceUrl: string): Recipe | null {
  const extractors: [ExtractionMethod, (d: Document) => RawRecipe | null][] = [
    ['json-ld', findJsonLdRecipe],
    ['microdata', findMicrodataRecipe],
  ];
  let tips: string[] | undefined;
  for (const [method, extract] of extractors) {
    const raw = extract(doc);
    if (!raw) continue;
    tips ??= findTips(doc);
    const recipe = buildRecipe(raw, {
      sourceUrl,
      fallbackTitle: fallbackTitle(doc),
      extractedBy: method,
      extraTips: tips,
    });
    if (recipe) return recipe;
  }
  return null;
}

export { fallbackTitle };
