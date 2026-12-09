import { ingredientAmount } from './ingredients';
import type { Recipe } from './recipe';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: string): string | undefined {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** Render a recipe as a small HTML document; Drive converts it to a Google Doc on upload. */
export function renderRecipeHtml(recipe: Recipe): string {
  const e = escapeHtml;
  const parts: string[] = [];

  parts.push(`<h1>${e(recipe.title)}</h1>`);

  const href = safeHref(recipe.sourceUrl);
  parts.push(
    href
      ? `<p><b>Source:</b> <a href="${e(href)}">${e(href)}</a></p>`
      : `<p><b>Source:</b> ${e(recipe.sourceUrl)}</p>`,
  );

  const meta: string[] = [];
  if (recipe.yield) meta.push(`<b>Yield:</b> ${e(recipe.yield)}`);
  if (recipe.times.prep) meta.push(`<b>Prep:</b> ${e(recipe.times.prep)}`);
  if (recipe.times.cook) meta.push(`<b>Cook:</b> ${e(recipe.times.cook)}`);
  if (recipe.times.total) meta.push(`<b>Total:</b> ${e(recipe.times.total)}`);
  if (meta.length) parts.push(`<p>${meta.join(' &nbsp;·&nbsp; ')}</p>`);

  if (recipe.ingredients.length) {
    parts.push('<h2>Ingredients</h2>', '<ul>');
    for (const i of recipe.ingredients) {
      const amount = ingredientAmount(i);
      parts.push(amount ? `<li><b>${e(amount)}</b> ${e(i.name)}</li>` : `<li>${e(i.name)}</li>`);
    }
    parts.push('</ul>');
  }

  if (recipe.instructions.length) {
    parts.push('<h2>Instructions</h2>');
    for (const section of recipe.instructions) {
      if (section.name) parts.push(`<h3>${e(section.name)}</h3>`);
      parts.push('<ol>', ...section.steps.map((s) => `<li>${e(s)}</li>`), '</ol>');
    }
  }

  if (recipe.tips.length) {
    parts.push('<h2>Tips</h2>', '<ul>', ...recipe.tips.map((t) => `<li>${e(t)}</li>`), '</ul>');
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(recipe.title)}</title></head><body>${parts.join('')}</body></html>`;
}
