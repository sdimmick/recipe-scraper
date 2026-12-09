export class NotSignedInError extends Error {
  constructor() {
    super('Not connected to Google Drive.');
    this.name = 'NotSignedInError';
  }
}

/**
 * Get an OAuth token via chrome.identity. Non-interactive calls throw NotSignedInError when
 * the user hasn't granted access yet; interactive calls show Google's consent screen.
 */
export async function getToken(interactive: boolean): Promise<string> {
  try {
    // Recent Chrome resolves to { token, grantedScopes }; older versions resolved to a string.
    const result: unknown = await chrome.identity.getAuthToken({ interactive });
    const token =
      typeof result === 'string' ? result : (result as { token?: string } | undefined)?.token;
    if (!token) throw new NotSignedInError();
    return token;
  } catch (err) {
    if (err instanceof NotSignedInError) throw err;
    if (!interactive) throw new NotSignedInError();
    throw err instanceof Error ? err : new Error(String(err));
  }
}

export async function isSignedIn(): Promise<boolean> {
  try {
    await getToken(false);
    return true;
  } catch {
    return false;
  }
}

export async function invalidateToken(token: string): Promise<void> {
  await chrome.identity.removeCachedAuthToken({ token });
}

/** Revoke the grant at Google and clear Chrome's token cache. */
export async function disconnect(): Promise<void> {
  try {
    const token = await getToken(false);
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).catch(() => undefined);
    await invalidateToken(token);
  } catch {
    // Not signed in: nothing to revoke.
  }
  await chrome.identity.clearAllCachedAuthTokens();
}
