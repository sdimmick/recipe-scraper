import { cleanText, elementLines, hasBullet, stripBullet } from './text';

/** Elements that never contain recipe content. */
const NOISE =
  'script, style, aside, form, iframe, nav, figure, noscript, button, [class*="ad-"], [class*="advert"], [class*="sponsor"], [id^="ad-"]';

/**
 * Heading level of an element: 1–6 for <h1>–<h6>, 7 for a "pseudo heading" (a short paragraph
 * whose whole text is bold, e.g. <p><strong>Ingredients</strong></p>), otherwise undefined.
 */
export function headingLevel(el: Element): number | undefined {
  const m = /^H([1-6])$/.exec(el.tagName);
  if (m) return Number(m[1]);
  if (el.tagName === 'P' && el.children.length === 1) {
    const child = el.firstElementChild!;
    const text = cleanText(el.textContent);
    if (child.matches('strong, b') && text.length <= 60 && cleanText(child.textContent) === text) {
      return 7;
    }
  }
  return undefined;
}

export function headingText(el: Element): string {
  return cleanText(el.textContent)
    .replace(/[’‘]/g, "'")
    .replace(/[\s:!.]+$/, '');
}

/** All headings (real and pseudo) under `root`, in document order. */
export function headings(root: ParentNode): Element[] {
  return [...root.querySelectorAll('h1, h2, h3, h4, h5, h6, p')].filter(
    (el) => headingLevel(el) !== undefined,
  );
}

export interface Block {
  el: Element;
  lines: string[];
  /** A <ul>/<ol>, or a paragraph of bulleted lines ("* 2 eggs<br>* 1 cup milk"). */
  isList: boolean;
  /** Paragraph that opens with a bold label: "<strong>Sear the chicken:</strong> Heat…". */
  isLabeled: boolean;
}

function toBlock(el: Element): Block {
  const raw = elementLines(el);
  const isRealList = el.matches('ul, ol') || el.querySelector('ul, ol') !== null;
  const bulleted = raw.length >= 2 && raw.filter(hasBullet).length >= raw.length * 0.6;
  return {
    el,
    lines: raw.map(stripBullet).filter(Boolean),
    isList: isRealList || bulleted,
    isLabeled: !isRealList && opensWithBoldLabel(el),
  };
}

/** True for "<strong>Label:</strong> text" and "<strong>Label</strong>: text". */
function opensWithBoldLabel(el: Element): boolean {
  const first = el.firstElementChild;
  if (!first?.matches('strong, b')) return false;
  const label = cleanText(first.textContent);
  if (!label || !cleanText(el.textContent).startsWith(label)) return false;
  const after = (first.nextSibling?.textContent ?? '').trimStart();
  return label.endsWith(':') || after.startsWith(':');
}

/**
 * Content blocks after `heading`, up to the next heading at the same or a higher level, or one
 * for which `stopAt` returns true. Lower-level sub-headings ("For the sauce") are skipped, not
 * returned.
 */
export function sectionBlocks(
  heading: Element,
  stopAt: (h: Element) => boolean = () => false,
): Block[] {
  const level = headingLevel(heading) ?? 7;
  const blocks: Block[] = [];
  for (let el = heading.nextElementSibling; el; el = el.nextElementSibling) {
    const l = headingLevel(el);
    if (l !== undefined) {
      if (l <= level || stopAt(el)) break;
      continue;
    }
    if (el.matches(NOISE)) continue;
    const block = toBlock(el);
    if (block.lines.length) blocks.push(block);
  }
  return blocks;
}

/**
 * Blog posts often write each step or tip as a paragraph opening with a bold label. When at least
 * two blocks do that, keep only those: it drops chatty intros like "Here are my secrets…".
 */
export function preferLabeled(blocks: Block[]): Block[] {
  const labeled = blocks.filter((b) => b.isLabeled);
  return labeled.length >= 2 ? labeled : blocks;
}
