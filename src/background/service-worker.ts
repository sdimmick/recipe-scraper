import { NotSignedInError } from '../lib/auth';
import { createFolder, createRecipeDoc } from '../lib/drive';
import type { Request, Response } from '../lib/messages';

/**
 * Drive writes run here rather than in the popup so a save still completes if the popup closes.
 * The badge shows the outcome in that case.
 */
async function handle(request: Request): Promise<unknown> {
  switch (request.type) {
    case 'save': {
      const doc = await createRecipeDoc(request.recipe);
      await flashBadge('✓', '#188038');
      return doc;
    }
    case 'createFolder':
      return createFolder(request.name.trim() || 'Recipes');
  }
}

async function flashBadge(text: string, color: string) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => void chrome.action.setBadgeText({ text: '' }), 4000);
}

chrome.runtime.onMessage.addListener((request: Request, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;
  handle(request)
    .then((value) => sendResponse({ ok: true, value } satisfies Response<unknown>))
    .catch((err: unknown) => {
      if (request.type === 'save') void flashBadge('!', '#d93025');
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        notSignedIn: err instanceof NotSignedInError,
      } satisfies Response<unknown>);
    });
  return true; // async response
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) void chrome.runtime.openOptionsPage();
});
