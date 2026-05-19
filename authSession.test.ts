import { describe, expect, it, vi } from 'vitest';
import {
  AUTH_EMAIL_STORAGE_KEY,
  completeAuthRedirect,
  getRememberedEmail,
  rememberEmail,
} from './authSession';

describe('auth session helpers', () => {
  const installBrowserStorage = () => {
    const values = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        clear: () => values.clear(),
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });
    vi.stubGlobal('localStorage', window.localStorage);
    vi.stubGlobal('document', { title: 'AgileFlow AI' });
  };

  it('exchanges a PKCE auth code from the redirect URL', async () => {
    installBrowserStorage();
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
    const getSession = vi.fn().mockResolvedValue({ data: { session: null }, error: null });
    const replaceState = vi.fn();

    await completeAuthRedirect(
      { auth: { exchangeCodeForSession, getSession } } as any,
      'http://127.0.0.1:5173/?code=abc',
      { replaceState } as any,
    );

    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(replaceState).toHaveBeenCalledWith({}, document.title, '/');
  });

  it('sets an implicit session from access and refresh tokens in the URL hash', async () => {
    installBrowserStorage();
    const setSession = vi.fn().mockResolvedValue({ error: null });
    const getSession = vi.fn().mockResolvedValue({ data: { session: null }, error: null });

    await completeAuthRedirect(
      { auth: { setSession, getSession } } as any,
      'http://127.0.0.1:5173/#access_token=access&refresh_token=refresh',
      { replaceState: vi.fn() } as any,
    );

    expect(setSession).toHaveBeenCalledWith({
      access_token: 'access',
      refresh_token: 'refresh',
    });
  });

  it('verifies a token hash from Supabase email templates', async () => {
    installBrowserStorage();
    const verifyOtp = vi.fn().mockResolvedValue({ error: null });
    const getSession = vi.fn().mockResolvedValue({ data: { session: null }, error: null });
    const replaceState = vi.fn();

    await completeAuthRedirect(
      { auth: { verifyOtp, getSession } } as any,
      'http://127.0.0.1:5173/auth/confirm?token_hash=hash&type=email',
      { replaceState } as any,
    );

    expect(verifyOtp).toHaveBeenCalledWith({
      token_hash: 'hash',
      type: 'email',
    });
    expect(replaceState).toHaveBeenCalledWith({}, document.title, '/');
  });

  it('remembers the last email locally for the next sign in', () => {
    installBrowserStorage();
    localStorage.clear();

    rememberEmail(' teammate@example.com ');

    expect(localStorage.getItem(AUTH_EMAIL_STORAGE_KEY)).toBe('teammate@example.com');
    expect(getRememberedEmail()).toBe('teammate@example.com');
  });
});
