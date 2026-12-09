import { describe, expect, it } from 'vitest';
import { ingredientAmount, parseIngredient } from '../src/lib/ingredients';

describe('parseIngredient', () => {
  it.each([
    ['2 cups flour', { quantity: '2', unit: 'cups', name: 'flour' }],
    [
      '1 ½ cups (190g) flour, sifted',
      { quantity: '1 1/2', unit: 'cups (190g)', name: 'flour, sifted' },
    ],
    ['1½ tsp salt', { quantity: '1 1/2', unit: 'tsp', name: 'salt' }],
    ['¾ cup sugar', { quantity: '3/4', unit: 'cup', name: 'sugar' }],
    ['2-3 cloves garlic', { quantity: '2-3', unit: 'cloves', name: 'garlic' }],
    ['2 to 3 Tbsp. olive oil', { quantity: '2 to 3', unit: 'Tbsp.', name: 'olive oil' }],
    ['1 (14 oz) can coconut milk', { quantity: '1', unit: '(14 oz) can', name: 'coconut milk' }],
    ['500g chicken thighs', { quantity: '500', unit: 'g', name: 'chicken thighs' }],
    ['2 large eggs', { quantity: '2', unit: undefined, name: 'large eggs' }],
    ['1 T butter', { quantity: '1', unit: 'T', name: 'butter' }],
    ['3 cups of water', { quantity: '3', unit: 'cups', name: 'water' }],
    ['0.5 l milk', { quantity: '0.5', unit: 'l', name: 'milk' }],
    ['2 lemons', { quantity: '2', unit: undefined, name: 'lemons' }],
    ['1 tomato', { quantity: '1', unit: undefined, name: 'tomato' }],
    ['1 tbsp lime juice', { quantity: '1', unit: 'tbsp', name: 'lime juice' }],
  ])('%s', (line, expected) => {
    expect(parseIngredient(line)).toEqual({ raw: line, ...expected });
  });

  it('leaves lines without an amount as the name', () => {
    expect(parseIngredient('Salt and pepper to taste')).toEqual({
      raw: 'Salt and pepper to taste',
      name: 'Salt and pepper to taste',
    });
  });

  it('formats the display amount', () => {
    expect(ingredientAmount(parseIngredient('1 ½ cups (190g) flour'))).toBe('1 1/2 cups (190g)');
    expect(ingredientAmount(parseIngredient('salt'))).toBeUndefined();
  });
});
