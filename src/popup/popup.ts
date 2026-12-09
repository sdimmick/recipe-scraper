import { AiUnavailableError, aiAvailability, extractWithAi } from '../lib/ai';
import { getToken, isSignedIn } from '../lib/auth';
import { extractRecipe, fallbackTitle } from '../lib/extract';
import { send } from '../lib/messages';
import { buildRecipe, type Recipe } from '../lib/recipe';
import { snapshotTab, type PageSnapshot } from '../lib/snapshot';
import { folderUrl, getSettings } from '../lib/storage';
import { findTips } from '../lib/tips';

type State = 'loading' | 'connect' | 'setup' | 'ai-download' | 'done' | 'error';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function show(state: State) {
  for (const section of document.querySelectorAll<HTMLElement>('section[data-state]')) {
    section.hidden = section.dataset.state !== state;
  }
}

function loading(text: string) {
  $('loading-text').textContent = text;
  show('loading');
}

function fail(err: unknown) {
  const e = err as Error & { notSignedIn?: boolean };
  if (e?.notSignedIn) return show('connect');
  $('error-text').textContent = e instanceof Error ? e.message : String(err);
  show('error');
}

const NO_RECIPE = "Couldn't find a recipe on this page.";

async function activeTabId(): Promise<number> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) throw new Error('No active tab.');
  return tab.id;
}

async function extractWithAiFallback(snapshot: PageSnapshot, doc: Document): Promise<Recipe> {
  let raw;
  try {
    raw = await extractWithAi(snapshot.text, {
      onDownloadProgress: (f) => loading(`Downloading on-device model… ${Math.round(f * 100)}%`),
    });
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      console.warn('On-device AI failed to start:', err.cause);
      throw new Error(
        `${NO_RECIPE} This page has no structured recipe data, and Chrome's on-device AI fallback ` +
          "can't run on this device. You can turn the fallback off in Settings.",
        { cause: err },
      );
    }
    throw err;
  }
  const recipe =
    raw &&
    buildRecipe(raw, {
      sourceUrl: snapshot.url,
      fallbackTitle: fallbackTitle(doc) ?? snapshot.title,
      extractedBy: 'ai',
      extraTips: findTips(doc),
    });
  if (!recipe) throw new Error(NO_RECIPE);
  return recipe;
}

let pending: { snapshot: PageSnapshot; doc: Document } | undefined;

async function save(recipe: Recipe) {
  loading(`Saving “${recipe.title}”…`);
  const created = await send({ type: 'save', recipe });
  const settings = await getSettings();
  $('done-title').textContent = recipe.title;
  $<HTMLAnchorElement>('done-link').href = created.webViewLink;
  $<HTMLAnchorElement>('folder-link').href = settings.folderId ? folderUrl(settings.folderId) : '#';
  $('done-note').textContent =
    `In your “${settings.folderName ?? 'Recipes'}” folder.` +
    (recipe.extractedBy === 'ai'
      ? ' Read by on-device AI, so double-check the quantities.'
      : recipe.extractedBy === 'page-layout'
        ? " This page had no recipe card, so it was read from the page's layout. Give it a quick check."
        : '');
  show('done');
}

async function scrapeAndSave() {
  loading('Reading recipe…');
  const snapshot = await snapshotTab(await activeTabId());
  const doc = new DOMParser().parseFromString(snapshot.html, 'text/html');

  const recipe = extractRecipe(doc, snapshot.url);
  if (recipe) return save(recipe);

  const { aiEnabled } = await getSettings();
  if (!aiEnabled) throw new Error(`${NO_RECIPE} (On-device AI fallback is off in Settings.)`);
  const availability = await aiAvailability();
  if (availability === 'unavailable') throw new Error(NO_RECIPE);
  if (availability === 'downloadable') {
    // Downloading the model requires a user click.
    pending = { snapshot, doc };
    return show('ai-download');
  }
  loading('No structured data. Reading the page with on-device AI…');
  return save(await extractWithAiFallback(snapshot, doc));
}

async function run() {
  try {
    loading('Checking…');
    if (!(await isSignedIn())) return show('connect');
    if (!(await getSettings()).folderId) return show('setup');
    await scrapeAndSave();
  } catch (err) {
    fail(err);
  }
}

$('connect-btn').addEventListener('click', async () => {
  try {
    loading('Waiting for Google sign-in…');
    await getToken(true);
    await run();
  } catch (err) {
    fail(err);
  }
});

$('setup-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const name = $<HTMLInputElement>('folder-name').value.trim() || 'Recipes';
    loading(`Creating “${name}” folder…`);
    await send({ type: 'createFolder', name });
    await run();
  } catch (err) {
    fail(err);
  }
});

$('ai-download-btn').addEventListener('click', async () => {
  if (!pending) return void run();
  try {
    loading('Starting model download…');
    const { snapshot, doc } = pending;
    pending = undefined;
    await save(await extractWithAiFallback(snapshot, doc));
  } catch (err) {
    fail(err);
  }
});

$('retry-btn').addEventListener('click', () => void run());
$('settings-link').addEventListener('click', (e) => {
  e.preventDefault();
  void chrome.runtime.openOptionsPage();
});

void run();
