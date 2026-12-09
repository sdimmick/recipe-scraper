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

/** Text lines of an element: list items, else paragraphs, else line breaks / block children. */
export function elementLines(el: Element): string[] {
  const lis = el.querySelectorAll('li');
  if (lis.length > 0) return [...lis].map((li) => cleanText(li.textContent)).filter(Boolean);
  const ps = el.querySelectorAll('p');
  if (ps.length > 0) return [...ps].map((p) => cleanText(p.textContent)).filter(Boolean);
  const clone = el.cloneNode(true) as Element;
  const doc = clone.ownerDocument;
  clone.querySelectorAll('br').forEach((br) => br.replaceWith(doc.createTextNode('\n')));
  clone
    .querySelectorAll('div, h1, h2, h3, h4, h5, h6')
    .forEach((b) => b.append(doc.createTextNode('\n')));
  return (clone.textContent ?? '')
    .split(/\n+/)
    .map((line) => cleanText(line))
    .filter(Boolean);
}
