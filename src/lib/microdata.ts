import type { InstructionSection, RawRecipe } from './recipe';
import { cleanText, elementLines } from './text';

const isRecipeType = (el: Element) =>
  (el.getAttribute('itemtype') ?? '').split(/\s+/).some((t) => /schema\.org\/Recipe$/i.test(t));

function propValue(el: Element): string {
  return (
    el.getAttribute('content') ??
    el.getAttribute('datetime') ??
    (el.tagName === 'META' ? '' : el.textContent) ??
    ''
  );
}

/** Elements with the given itemprop that belong to `root`'s scope, or to a nested HowTo scope. */
function props(root: Element, name: string): Element[] {
  return [...root.querySelectorAll(`[itemprop~="${name}"]`)].filter((el) => {
    const scope = el.parentElement?.closest('[itemscope]');
    return scope === root || (scope != null && root.contains(scope) && !isRecipeType(scope));
  });
}

function firstProp(root: Element, name: string): string | undefined {
  const own = props(root, name).find((el) => el.parentElement?.closest('[itemscope]') === root);
  const v = own ? cleanText(propValue(own)) : '';
  return v || undefined;
}

function instructions(root: Element): InstructionSection[] {
  const steps: string[] = [];
  for (const el of props(root, 'recipeInstructions')) {
    if (el.hasAttribute('itemscope')) {
      const text = el.querySelector('[itemprop~="text"]') ?? el;
      steps.push(cleanText(propValue(text)));
    } else if (el.getAttribute('content')) {
      steps.push(cleanText(el.getAttribute('content')));
    } else {
      steps.push(...elementLines(el));
    }
  }
  const filtered = steps.filter(Boolean);
  return filtered.length ? [{ steps: filtered }] : [];
}

export function findMicrodataRecipe(doc: Document): RawRecipe | null {
  const root = [...doc.querySelectorAll('[itemscope][itemtype]')].find(isRecipeType);
  if (!root) return null;
  const ingredientEls = [...props(root, 'recipeIngredient'), ...props(root, 'ingredients')];
  return {
    title: firstProp(root, 'name'),
    yield: firstProp(root, 'recipeYield'),
    prepTime: firstProp(root, 'prepTime'),
    cookTime: firstProp(root, 'cookTime'),
    totalTime: firstProp(root, 'totalTime'),
    ingredients: ingredientEls.map((el) => cleanText(propValue(el))).filter(Boolean),
    instructions: instructions(root),
    tips: [],
  };
}
