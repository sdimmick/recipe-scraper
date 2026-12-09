import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AiUnavailableError,
  extractWithAi,
  parseAiResponse,
  truncateForModel,
} from '../src/lib/ai';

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

describe('extractWithAi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turns session-creation failures into AiUnavailableError', async () => {
    vi.stubGlobal('LanguageModel', {
      availability: async () => 'available',
      create: async () => {
        throw new DOMException(
          'The device is unable to create a session to run the model.',
          'NotSupportedError',
        );
      },
    });
    await expect(extractWithAi('text')).rejects.toBeInstanceOf(AiUnavailableError);
  });

  it('throws AiUnavailableError when the Prompt API is missing', async () => {
    await expect(extractWithAi('text')).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
