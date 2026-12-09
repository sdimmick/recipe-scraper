export interface PageSnapshot {
  url: string;
  title: string;
  html: string;
  /** Rendered text of the most recipe-like region, used by the AI fallback. */
  text: string;
}

/**
 * Runs inside the page via chrome.scripting.executeScript, so it must be self-contained:
 * no imports or references to anything outside the function body.
 */
export function capturePage(): PageSnapshot {
  const region =
    document.querySelector<HTMLElement>(
      '[itemtype*="schema.org/Recipe"], .wprm-recipe-container, .tasty-recipes, .mv-create-card, .recipe-card',
    ) ??
    document.querySelector<HTMLElement>('main, article, [role="main"]') ??
    document.body;
  return {
    url: location.href,
    title: document.title,
    html: document.documentElement.outerHTML,
    text: region.innerText,
  };
}

export class RestrictedPageError extends Error {
  constructor() {
    super("Chrome doesn't let extensions read this page. Open a recipe on a regular website.");
    this.name = 'RestrictedPageError';
  }
}

export async function snapshotTab(tabId: number): Promise<PageSnapshot> {
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: capturePage });
    if (!res?.result) throw new RestrictedPageError();
    return res.result as PageSnapshot;
  } catch (err) {
    if (
      err instanceof Error &&
      /cannot access|cannot be scripted|chrome:\/\/|extensions gallery/i.test(err.message)
    ) {
      throw new RestrictedPageError();
    }
    throw err;
  }
}
