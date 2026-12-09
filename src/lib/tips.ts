import { headingText, headings, preferLabeled, sectionBlocks } from './sections';
import { cleanText, elementLines, stripBullet } from './text';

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

const TIP_WORDS = String.raw`(?:notes?|tips?|tips?\s*(?:&|and)\s*(?:tricks|notes)|notes?\s*(?:&|and)\s*tips?|secrets?)`;
const TIPS_HEADING = new RegExp(
  String.raw`^(?:(?:recipe|cook's|cooks|chef's|chefs|baker's|helpful|expert|top|pro|my|quick|kitchen|success)\s+){0,3}${TIP_WORDS}$`,
  'i',
);

const MAX_TIP_LENGTH = 1000;
const MAX_TIPS = 20;

function clean(lines: string[]): string[] {
  return lines
    .map((l) => stripBullet(cleanText(l)))
    .filter(
      (l) => l && !TIPS_HEADING.test(l.replace(/[\s:!.]+$/, '')) && l.length <= MAX_TIP_LENGTH,
    )
    .slice(0, MAX_TIPS);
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
  for (const heading of headings(doc)) {
    if (TIPS_HEADING.test(headingText(heading))) {
      // Stop at any sub-heading too: "Chef's Secret: …" boxes aren't part of the tip list.
      const blocks = preferLabeled(sectionBlocks(heading, () => true));
      const lines = clean(blocks.flatMap((b) => b.lines));
      if (lines.length) return lines;
    }
  }
  return [];
}
