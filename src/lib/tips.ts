import { cleanText, elementLines } from './text';

/** Notes containers used by popular recipe-card plugins. */
const NOTES_SELECTORS = [
  '.wprm-recipe-notes',
  '.tasty-recipes-notes-body',
  '.tasty-recipes-notes',
  '.mv-create-notes-content',
  '.mv-create-notes',
  '.wpzoom-recipe-card .recipe-card-notes',
  '.recipe-card-notes',
  '.recipe-notes',
  '.recipe__notes',
  '.cooked-recipe-notes',
  '.easyrecipe .ERSNotes',
];

const TIPS_HEADING =
  /^(?:recipe\s+|cook'?s\s+|chef'?s\s+|helpful\s+|expert\s+|top\s+)?(?:notes?|tips?|tips?\s*(?:&|and)\s*(?:tricks|notes)|notes?\s*(?:&|and)\s*tips?)\s*:?$/i;

const MAX_TIP_LENGTH = 1000;
const MAX_TIPS = 20;

function clean(lines: string[]): string[] {
  return lines
    .map(cleanText)
    .filter((l) => l && !TIPS_HEADING.test(l) && l.length <= MAX_TIP_LENGTH)
    .slice(0, MAX_TIPS);
}

function linesAfterHeading(heading: Element): string[] {
  const level = Number(heading.tagName.slice(1));
  const lines: string[] = [];
  for (let el = heading.nextElementSibling; el; el = el.nextElementSibling) {
    const m = /^H([1-6])$/.exec(el.tagName);
    if (m && Number(m[1]) <= level) break;
    if (el.matches('script, style, aside, form, iframe, [class*="ad-"], [class*="advert"]'))
      continue;
    lines.push(...elementLines(el));
  }
  return lines;
}

/** Author tips/notes. Tries plugin containers first, then "Notes"/"Tips" headings. */
export function findTips(doc: Document): string[] {
  for (const selector of NOTES_SELECTORS) {
    const el = doc.querySelector(selector);
    if (el) {
      const lines = clean(elementLines(el));
      if (lines.length) return lines;
    }
  }
  for (const heading of doc.querySelectorAll('h2, h3, h4, h5')) {
    if (TIPS_HEADING.test(cleanText(heading.textContent))) {
      const lines = clean(linesAfterHeading(heading));
      if (lines.length) return lines;
    }
  }
  return [];
}
