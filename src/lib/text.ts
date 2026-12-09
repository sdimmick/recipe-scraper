const ENTITY_RE = /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]+);/i;

let parser: DOMParser | undefined;

function decodeOnce(s: string): string {
  parser ??= new DOMParser();
  return parser.parseFromString(`<!doctype html><body>${s}`, 'text/html').body.textContent ?? '';
}

/**
 * Strip HTML tags, decode entities (including double-encoded ones such as `&amp;#39;`, which
 * show up surprisingly often in JSON-LD), and collapse whitespace.
 */
export function cleanText(input: unknown): string {
  if (input == null) return '';
  let s = String(input);
  if (/[<&]/.test(s)) {
    s = decodeOnce(s);
    if (ENTITY_RE.test(s)) s = decodeOnce(s.replace(/</g, '&lt;'));
  }
  // \s also matches non-breaking spaces.
  return s.replace(/\s+/g, ' ').trim();
}

const LINE_BREAK = '\u2028';

/**
 * Split one element's text on <br> and block-level children. Newlines in the HTML source are
 * ordinary whitespace, so they never split lines.
 */
function splitLines(el: Element): string[] {
  const clone = el.cloneNode(true) as Element;
  const doc = clone.ownerDocument;
  clone.querySelectorAll('br').forEach((br) => br.replaceWith(doc.createTextNode(LINE_BREAK)));
  clone
    .querySelectorAll('div, p, li, h1, h2, h3, h4, h5, h6')
    .forEach((b) => b.append(doc.createTextNode(LINE_BREAK)));
  return (clone.textContent ?? '')
    .split(LINE_BREAK)
    .map((line) => cleanText(line))
    .filter(Boolean);
}

/** Text lines of an element: list items, else paragraphs (split on <br>), else line breaks. */
export function elementLines(el: Element): string[] {
  const lis = el.querySelectorAll('li');
  if (lis.length > 0) return [...lis].map((li) => cleanText(li.textContent)).filter(Boolean);
  const ps = el.querySelectorAll('p');
  if (ps.length > 0) return [...ps].flatMap(splitLines);
  return splitLines(el);
}

const BULLET = /^\s*(?:[*•·▪▢□✓✔◦‣-]|\u2022)\s+/;

export function hasBullet(line: string): boolean {
  return BULLET.test(line);
}

export function stripBullet(line: string): string {
  return line.replace(BULLET, '').trim();
}

/** "Step 3: Stir." / "3. Stir." → "Stir." */
export function stripStepNumber(line: string): string {
  return line.replace(/^\s*(?:step\s*)?\d+\s*[.):-]\s+/i, '').trim();
}
