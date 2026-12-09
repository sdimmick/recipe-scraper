export interface Settings {
  folderId?: string;
  folderName?: string;
  /** Use Chrome's on-device model when a page has no structured recipe data. */
  aiEnabled: boolean;
}

export const DEFAULT_FOLDER_NAME = 'Recipes';
const DEFAULTS: Settings = { aiEnabled: true };

export async function getSettings(): Promise<Settings> {
  const stored = (await chrome.storage.local.get([
    'folderId',
    'folderName',
    'aiEnabled',
  ])) as Partial<Settings>;
  return { ...DEFAULTS, ...stored };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await chrome.storage.local.set(patch);
}

export function folderUrl(folderId: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}
