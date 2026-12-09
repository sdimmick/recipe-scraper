import { parseIngredient } from './ingredients';
import type { InstructionSection } from './recipe';
import { headingText, headings, preferLabeled, sectionBlocks, type Block } from './sections';
import { stripStepNumber } from './text';

/**
 * Fallback for pages without usable schema.org data: find "Ingredients" and "Instructions"
 * sections by their headings and read the lists and paragraphs under them.
 */

const INGREDIENTS = /^(?:the\s+)?ingredients?\b/i;
const STEPS =
  /^(?:the\s+)?(?:instructions?|directions?|method|steps|preparation|how\s+to\s+(?:make|cook|prepare)\b)/i;
// Sections that end an ingredients/instructions section even when they're sub-headings.
const OTHER_SECTION =
  /^(?:equipment|tools|kitchen tools|nutrition|notes?|tips?|faqs?|variations?|storage|serving)\b|tips?$/i;

/** Most specific first: a post's content area beats a wrapper that also holds related posts. */
const ROOT_SELECTORS = [
  '.entry-content',
  '.post-content',
  '.article-content',
  'article',
  'main',
  '[role="main"]',
];

export interface HeuristicRecipe {
  ingredients: string[];
  instructions: InstructionSection[];
}

function looksLikeIngredients(lines: string[]): boolean {
  const amounts = lines.filter(
    (l) => parseIngredient(l).quantity !== undefined || /\bto taste\b|\boptional\b/i.test(l),
  );
  return amounts.length >= Math.max(1, lines.length * 0.4);
}

/** Split the ingredients section into ingredient lines and any steps that follow them. */
function readIngredientSection(blocks: Block[]): { ingredients: string[]; trailing: Block[] } {
  const ingredients: string[] = [];
  const trailing: Block[] = [];
  for (const block of blocks) {
    // An unbulleted paragraph of short lines ("4 cups water<br>3 tea bags") is a list too, if
    // its lines read like ingredients.
    const listLike = block.isList || (block.lines.length >= 2 && looksLikeIngredients(block.lines));
    if (listLike) {
      // The first list is the ingredients; later lists count only if they look like ingredients
      // (an unlabeled equipment list shouldn't).
      if (ingredients.length === 0 || looksLikeIngredients(block.lines)) {
        if (trailing.length === 0) ingredients.push(...block.lines);
      }
    } else if (ingredients.length > 0) {
      trailing.push(block); // prose after the list: possibly the method
    }
    // Prose before the first list is an intro; skip it.
  }
  return { ingredients, trailing };
}

function stepsFrom(blocks: Block[]): string[] {
  return preferLabeled(blocks)
    .flatMap((b) => b.lines)
    .map(stripStepNumber)
    .filter(Boolean);
}

export function findHeuristicRecipe(doc: Document): HeuristicRecipe | null {
  const root = ROOT_SELECTORS.map((sel) => doc.querySelector(sel)).find(Boolean) ?? doc.body;
  if (!root) return null;
  const all = headings(root);
  const ingHeading = all.find((h) => INGREDIENTS.test(headingText(h)));
  if (!ingHeading) return null;

  const isStepsHeading = (h: Element) => STEPS.test(headingText(h));
  const ends = (h: Element) => isStepsHeading(h) || OTHER_SECTION.test(headingText(h));

  const { ingredients, trailing } = readIngredientSection(sectionBlocks(ingHeading, ends));

  const stepsHeading = all.find(
    (h) =>
      isStepsHeading(h) && ingHeading.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  let steps = stepsHeading
    ? stepsFrom(sectionBlocks(stepsHeading, (h) => OTHER_SECTION.test(headingText(h))))
    : [];
  // No (useful) instructions heading: some posts put the method right after the ingredients.
  if (steps.length === 0 && trailing.length >= 2) steps = stepsFrom(trailing);

  if (ingredients.length < 2 && steps.length === 0) return null;
  return { ingredients, instructions: steps.length ? [{ steps }] : [] };
}
