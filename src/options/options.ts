import { aiAvailability } from '../lib/ai';
import { disconnect, getToken, isSignedIn } from '../lib/auth';
import { send } from '../lib/messages';
import { folderUrl, getSettings, saveSettings } from '../lib/storage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function showError(err: unknown) {
  const el = $('error-text');
  el.textContent = err instanceof Error ? err.message : String(err);
  el.hidden = false;
}

const AI_STATUS: Record<string, string> = {
  available: 'The on-device model is ready.',
  downloadable: "The model isn't downloaded yet. You'll be asked the first time it's needed.",
  downloading: 'The model is downloading.',
  unavailable: "Chrome's built-in AI isn't available in this browser or on this device.",
};

async function render() {
  $('error-text').hidden = true;
  const [signedIn, settings, ai] = await Promise.all([
    isSignedIn(),
    getSettings(),
    aiAvailability(),
  ]);

  $('account-status').textContent = signedIn ? 'Connected.' : 'Not connected.';
  $('connect-btn').hidden = signedIn;
  $('disconnect-btn').hidden = !signedIn;

  const folderStatus = $('folder-status');
  folderStatus.replaceChildren();
  if (settings.folderId) {
    const a = document.createElement('a');
    a.href = folderUrl(settings.folderId);
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = settings.folderName ?? 'Recipes';
    folderStatus.append('Saving to ', a, '.');
  } else {
    folderStatus.textContent =
      'No folder yet. One is created when you connect and save your first recipe.';
  }
  $<HTMLButtonElement>('folder-form').querySelector('button')!.disabled = !signedIn;

  $<HTMLInputElement>('ai-enabled').checked = settings.aiEnabled;
  $('ai-status').textContent = AI_STATUS[ai] ?? '';
}

$('connect-btn').addEventListener('click', async () => {
  try {
    await getToken(true);
  } catch (err) {
    showError(err);
  }
  await render();
});

$('disconnect-btn').addEventListener('click', async () => {
  await disconnect();
  await render();
});

$('folder-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await send({ type: 'createFolder', name: $<HTMLInputElement>('folder-name').value });
  } catch (err) {
    showError(err);
  }
  await render();
});

$('ai-enabled').addEventListener('change', (e) => {
  void saveSettings({ aiEnabled: (e.target as HTMLInputElement).checked });
});

void render();
