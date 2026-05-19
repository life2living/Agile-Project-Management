import type { SupabaseClient } from '@supabase/supabase-js';

export const SIGN_IN_COOLDOWN_SECONDS = 60;
export const SIGN_IN_TIMEOUT_MS = 20000;

export const sendMagicLinkWithTimeout = async (
  client: Pick<SupabaseClient, 'auth'>,
  email: string,
  redirectTo: string,
  timeoutMs = SIGN_IN_TIMEOUT_MS,
) => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Sign-in email request timed out. Please check your network and try again.'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      client.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: redirectTo,
        },
      }),
      timeout,
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

export const verifyEmailOtp = (
  client: Pick<SupabaseClient, 'auth'>,
  email: string,
  token: string,
) => {
  return client.auth.verifyOtp({
    email,
    token,
    type: 'email',
  });
};
