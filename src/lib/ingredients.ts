export interface Ingredient {
  /** Original line, cleaned. */
  raw: string;
  /** e.g. "1 1/2", "2-3". Undefined when the line has no leading amount ("salt to taste"). */
  quantity?: string;
  /** e.g. "cups", "(14 oz) can". */
  unit?: string;
  name: string;
}

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};

const NUMBER = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)`;
const RANGE_SEP = String.raw`\s*(?:-|–|—|to|or)\s*`;
const QUANTITY_RE = new RegExp(
  String.raw`^(${NUMBER}(?:${RANGE_SEP}${NUMBER})?)(?=[\s(]|[a-zA-Z]|$)\s*`,
  'i',
);
const PAREN_RE = /^(\([^)]*\))\s*/;

const UNITS = [
  'fluid ounces?',
  'fl\\.? ?oz\\.?',
  'cups?',
  'tablespoons?',
  'tbsps?\\.?',
  'tbs\\.?',
  'teaspoons?',
  'tsps?\\.?',
  'ounces?',
  'oz\\.?',
  'pounds?',
  'lbs?\\.?',
  'kilograms?',
  'kgs?',
  'grams?',
  'gr?\\.?',
  'milligrams?',
  'mg',
  'millilit(?:er|re)s?',
  'ml',
  'centilit(?:er|re)s?',
  'cl',
  'decilit(?:er|re)s?',
  'dl',
  'lit(?:er|re)s?',
  'l',
  'pints?',
  'pts?\\.?',
  'quarts?',
  'qts?\\.?',
  'gallons?',
  'gal\\.?',
  'sticks?',
  'cloves?',
  'pinch(?:es)?',
  'dash(?:es)?',
  'cans?',
  'tins?',
  'jars?',
  'bottles?',
  'packages?',
  'pkgs?\\.?',
  'packets?',
  'envelopes?',
  'slices?',
  'sprigs?',
  'bunch(?:es)?',
  'heads?',
  'handfuls?',
  'inch(?:es)?',
  'stalks?',
  'pieces?',
  'leaves',
  'leaf',
  'drops?',
  'scoops?',
  'bags?',
  'boxes',
  'box',
  'containers?',
  'fillets?',
  'knobs?',
  'ears?',
];
// Single letters: T = tablespoon, t = teaspoon, c = cup. The lookahead stops any unit from
// matching the start of a longer word ("2 large eggs" must not read as "2 l").
const UNIT_RE = new RegExp(
  String.raw`^(?:${[...UNITS, 't\\.?', 'c\\.?'].join('|')})(?![a-z])\s*`,
  'i',
);

function normalizeFractions(s: string): string {
  return s
    .replace(/(\d)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, '$1 $2')
    .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/g, (c) => UNICODE_FRACTIONS[c] ?? c)
    .replace(/(\d)\s*⁄\s*(\d)/g, '$1/$2');
}

/** Split "1 ½ cups (190g) flour, sifted" into quantity "1 1/2", unit "cups (190g)", name "flour, sifted". */
export function parseIngredient(line: string): Ingredient {
  const raw = line.trim();
  let rest = normalizeFractions(raw);

  const q = QUANTITY_RE.exec(rest);
  if (!q?.[1]) return { raw, name: raw };
  const quantity = q[1]
    .replace(/\s+/g, ' ')
    .replace(/\s*(-|–|—)\s*/, '-')
    .trim();
  rest = rest.slice(q[0].length);

  const unitParts: string[] = [];
  const takeParen = () => {
    const p = PAREN_RE.exec(rest);
    if (p?.[1]) {
      unitParts.push(p[1]);
      rest = rest.slice(p[0].length);
    }
  };
  takeParen();
  const u = UNIT_RE.exec(rest);
  if (u) {
    unitParts.push(u[0].trim());
    rest = rest.slice(u[0].length);
    takeParen();
  }

  const name = rest.replace(/^of\s+/i, '').trim();
  if (!name) return { raw, name: raw };
  return { raw, quantity, unit: unitParts.length ? unitParts.join(' ') : undefined, name };
}

/** Display form used in the Doc: amount part (bold) and name. */
export function ingredientAmount(i: Ingredient): string | undefined {
  if (!i.quantity) return undefined;
  return [i.quantity, i.unit].filter(Boolean).join(' ');
}
