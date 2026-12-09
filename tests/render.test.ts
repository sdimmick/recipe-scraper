import { describe, expect, it } from 'vitest';
import { parseIngredient } from '../src/lib/ingredients';
import type { Recipe } from '../src/lib/recipe';
import { renderRecipeHtml } from '../src/lib/render';

const recipe: Recipe = {
  title: 'Tom & Jerry <Pie>',
  sourceUrl: 'https://example.com/pie?x=1&y=2',
  yield: '8 slices',
  times: { prep: '20 min', total: '1 hr' },
  ingredients: [parseIngredient('2 cups flour'), parseIngredient('Salt to taste')],
  instructions: [{ name: 'Crust', steps: ['Mix.', 'Roll <thin>.'] }, { steps: ['Bake.'] }],
  tips: ['Chill the dough.'],
  extractedBy: 'json-ld',
};

function parse(html: string) {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('renderRecipeHtml', () => {
  it('renders title, source link, meta, ingredients, sections and tips', () => {
    const doc = parse(renderRecipeHtml(recipe));
    expect(doc.querySelector('h1')!.textContent).toBe('Tom & Jerry <Pie>');
    const link = doc.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('https://example.com/pie?x=1&y=2');
    expect(doc.body.textContent).toContain('Yield: 8 slices');
    expect(doc.body.textContent).toContain('Prep: 20 min');
    expect(doc.body.textContent).not.toContain('Cook:');
    const items = [...doc.querySelectorAll('ul')[0]!.querySelectorAll('li')];
    expect(items[0]!.innerHTML).toBe('<b>2 cups</b> flour');
    expect(items[1]!.innerHTML).toBe('Salt to taste');
    expect([...doc.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Crust']);
    expect(doc.querySelectorAll('ol')).toHaveLength(2);
    expect([...doc.querySelectorAll('h2')].map((h) => h.textContent)).toEqual([
      'Ingredients',
      'Instructions',
      'Tips',
    ]);
  });

  it('escapes all content and does not link non-http URLs', () => {
    const html = renderRecipeHtml({ ...recipe, sourceUrl: 'javascript:alert(1)', tips: [] });
    expect(html).not.toContain('<Pie>');
    expect(html).not.toContain('<thin>');
    expect(parse(html).querySelector('a')).toBeNull();
    expect(html).not.toContain('<h2>Tips</h2>');
  });
});
