import { describe, expect, it } from 'vitest';
import { parseAiResponse, truncateForModel } from '../src/lib/ai';

describe('parseAiResponse', () => {
  it('maps a valid response and strips step numbers', () => {
    const r = parseAiResponse(
      JSON.stringify({
        isRecipe: true,
        title: 'Soup',
        yield: '',
        ingredients: ['1 onion', ' '],
        instructions: ['1. Chop the onion.', 'Step 2: Simmer.'],
        tips: [],
      }),
    );
    expect(r).toEqual({
      title: 'Soup',
      yield: undefined,
      ingredients: ['1 onion'],
      instructions: [{ steps: ['Chop the onion.', 'Simmer.'] }],
      tips: [],
    });
  });

  it('rejects non-recipes, empty recipes and bad JSON', () => {
    expect(parseAiResponse('{"isRecipe":false}')).toBeNull();
    expect(parseAiResponse('{"isRecipe":true,"ingredients":[],"instructions":["x"]}')).toBeNull();
    expect(parseAiResponse('not json')).toBeNull();
  });
});

describe('truncateForModel', () => {
  it('compacts whitespace and truncates to the token budget', () => {
    expect(truncateForModel('a  b\n\n\nc', 10000)).toBe('a b\nc');
    expect(truncateForModel('x'.repeat(100000), 4000)).toHaveLength(7500);
  });
});
