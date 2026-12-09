import { describe, expect, it } from 'vitest';
import { extractStructured } from '../src/lib/extract';
import { loadFixture } from './helpers';

const URL = 'https://example.com/recipe';

describe('extractStructured', () => {
  it('finds a Recipe inside a JSON-LD @graph and normalizes it', () => {
    const r = extractStructured(loadFixture('jsonld-graph.html'), URL)!;
    expect(r.extractedBy).toBe('json-ld');
    expect(r.title).toBe('The Best Banana Bread – Easy');
    expect(r.sourceUrl).toBe(URL);
    expect(r.yield).toBe('1 loaf (10 slices)');
    expect(r.times).toEqual({ prep: '15 min', cook: '1 hr', total: '1 hr 15 min' });
    expect(r.ingredients.map((i) => i.raw)).toContain('1/3 cup (75g) butter, melted');
    expect(r.ingredients[1]).toMatchObject({
      quantity: '1/3',
      unit: 'cup (75g)',
      name: 'butter, melted',
    });
    expect(r.instructions).toEqual([
      {
        name: undefined,
        steps: [
          'Preheat the oven to 350°F (175°C).',
          'Mix the butter into the mashed bananas.',
          'Stir in the remaining ingredients and bake for 60 minutes.',
        ],
      },
    ]);
  });

  it('collects HowToTip and plugin notes as tips, and leaves out the author and backstory', () => {
    const r = extractStructured(loadFixture('jsonld-graph.html'), URL)!;
    expect(r.tips).toEqual([
      'Tent with foil if it browns too fast.',
      'Use very ripe bananas with lots of brown spots.',
      'Freezes well for up to 3 months.',
    ]);
    const all = JSON.stringify(r);
    expect(all).not.toContain('Jane Blogger');
    expect(all).not.toContain('grandmother');
    expect(all).not.toContain('BUY NOW');
  });

  it('keeps HowToSection names and handles @type arrays and top-level arrays', () => {
    const r = extractStructured(loadFixture('jsonld-sections.html'), URL)!;
    expect(r.title).toBe('Classic Lasagna');
    expect(r.yield).toBe('8');
    expect(r.instructions.map((s) => s.name)).toEqual(['Make the sauce', 'Assemble']);
    expect(r.instructions[1]!.steps).toHaveLength(2);
    expect(r.ingredients[1]).toMatchObject({
      quantity: '1',
      unit: '(28 oz) can',
      name: 'crushed tomatoes',
    });
  });

  it('splits newline-separated instruction strings (even with raw newlines in the JSON)', () => {
    const r = extractStructured(loadFixture('jsonld-string-instructions.html'), URL)!;
    expect(r.instructions[0]!.steps).toEqual([
      'Whisk the dry ingredients.',
      'Add eggs and milk.',
      'Cook on a hot griddle.',
    ]);
  });

  it('finds tips under a "Tips & Tricks" heading and stops at the next heading', () => {
    const r = extractStructured(loadFixture('jsonld-string-instructions.html'), URL)!;
    expect(r.tips).toEqual(["Don't overmix; lumps are fine.", 'Let the batter rest 5 minutes.']);
  });

  it('falls back to microdata and ignores nested Person names', () => {
    const r = extractStructured(loadFixture('microdata.html'), URL)!;
    expect(r.extractedBy).toBe('microdata');
    expect(r.title).toBe('Simple Guacamole');
    expect(r.yield).toBe('4 servings');
    expect(r.times.prep).toBe('10 min');
    expect(r.ingredients.map((i) => i.raw)).toEqual([
      '2 ripe avocados',
      '1 tbsp lime juice',
      '1/4 tsp salt',
    ]);
    expect(r.instructions[0]!.steps).toEqual([
      'Mash the avocados.',
      'Stir in lime juice and salt.',
    ]);
    expect(JSON.stringify(r)).not.toContain('Chef Bob');
  });

  it('returns null when there is no structured recipe', () => {
    expect(extractStructured(loadFixture('no-structured-data.html'), URL)).toBeNull();
  });
});
