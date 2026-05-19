import type { SupabaseClient } from '@supabase/supabase-js';

export const AUTH_EMAIL_STORAGE_KEY = 'agileflow-last-email';

export const getRememberedEmail = (): string => {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(AUTH_EMAIL_STORAGE_KEY) ?? '';
};

export const rememberEmail = (email: string): void => {
  if (typeof window === 'undefined') return;
  const trimmed = email.trim();
  if (trimmed) {
    window.localStorage.setItem(AUTH_EMAIL_STORAGE_KEY, trimmed);
  }
};

export const completeAuthRedirect = async (
  client: Pick<SupabaseClient, 'auth'>,
  href: string,
  historyApi: Pick<History, 'replaceState'> = window.history,
) => {
  const url = new URL(href);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const verificationType = url.searchParams.get('type');
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');

  if (code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;
    historyApi.replaceState({}, document.title, url.pathname || '/');
  } else if (tokenHash && verificationType) {
    const { error } = await client.auth.verifyOtp({
      token_hash: tokenHash,
      type: verificationType as any,
    });
    if (error) throw error;
    historyApi.replaceState({}, document.title, '/');
  } else if (accessToken && refreshToken) {
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    historyApi.replaceState({}, document.title, url.pathname || '/');
  }

  return client.auth.getSession();
};
