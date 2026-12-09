import { describe, expect, it } from 'vitest';
import { extractRecipe } from '../src/lib/extract';
import { findHeuristicRecipe } from '../src/lib/heuristic';
import { loadFixture } from './helpers';

const URL = 'https://example.com/recipe';

describe('page-layout fallback', () => {
  it('fills empty schema.org lists from the page and keeps schema.org metadata', () => {
    const r = extractRecipe(loadFixture('empty-jsonld-blog.html'), URL)!;
    expect(r.extractedBy).toBe('page-layout');
    expect(r.title).toBe('Lemon Garlic Chicken: Easy Weeknight Dinner!');
    expect(r.times).toEqual({ prep: '10 min', cook: '20 min', total: '30 min' });
    expect(r.yield).toBe('4');
    expect(r.ingredients.map((i) => i.raw)).toEqual([
      '1 lb chicken thighs',
      '2 tbsp olive oil',
      '4 garlic cloves, minced',
      '1 lemon, juiced',
      'Salt and pepper to taste',
    ]);
    expect(r.instructions).toEqual([
      {
        name: undefined,
        steps: [
          'Season: Pat the chicken dry and season it.',
          'Sear: Heat the oil and brown the chicken, 5 minutes per side.',
          'Finish: Add garlic and lemon juice and simmer 2 minutes.',
        ],
      },
    ]);
  });

  it('reads labeled tips, skipping the intro and sub-heading boxes', () => {
    const r = extractRecipe(loadFixture('empty-jsonld-blog.html'), URL)!;
    expect(r.tips).toEqual([
      'Dry the Chicken: Dry chicken browns better.',
      'Use Fresh Lemon: Bottled juice tastes flat.',
    ]);
    const all = JSON.stringify(r);
    for (const excluded of ['Editorial Team', 'aunt', 'Tongs', 'Foodie', 'chili flakes']) {
      expect(all).not.toContain(excluded);
    }
  });

  it('handles Ingredients/Instructions headings with sub-sections, skipping equipment and ads', () => {
    const r = extractRecipe(loadFixture('blog-headings.html'), URL)!;
    expect(r.extractedBy).toBe('page-layout');
    expect(r.title).toBe('Overnight Oats');
    expect(r.ingredients.map((i) => i.raw)).toEqual([
      '1/2 cup rolled oats',
      '1/2 cup milk',
      '1 tbsp chia seeds',
      'Fresh berries',
      '1 tsp honey',
    ]);
    expect(r.instructions[0]!.steps).toEqual([
      'Combine oats, milk and chia in a jar.',
      'Refrigerate overnight.',
      'Top with berries and honey.',
    ]);
    expect(r.tips).toEqual(['Keeps for 3 days in the fridge.']);
    expect(JSON.stringify(r)).not.toMatch(/Mason jar|Advertisement|Love this|kids/);
  });

  it('recognizes bold paragraphs as headings and strips step numbers', () => {
    const r = findHeuristicRecipe(loadFixture('pseudo-headings.html'))!;
    expect(r.ingredients).toEqual(['4 cups water', '3 black tea bags', '2 tbsp sugar']);
    expect(r.instructions[0]!.steps).toEqual([
      'Boil the water.',
      'Steep the tea for 5 minutes.',
      'Stir in sugar and chill.',
    ]);
  });

  it('finds nothing on pages without an ingredients section', () => {
    const doc = new DOMParser().parseFromString(
      '<article><h2>My trip to Italy</h2><ul><li>Rome</li><li>Florence</li></ul></article>',
      'text/html',
    );
    expect(findHeuristicRecipe(doc)).toBeNull();
    expect(extractRecipe(doc, URL)).toBeNull();
  });
});
