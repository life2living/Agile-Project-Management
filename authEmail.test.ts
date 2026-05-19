import { describe, expect, it, vi } from 'vitest';
import {
  SIGN_IN_COOLDOWN_SECONDS,
  sendMagicLinkWithTimeout,
  verifyEmailOtp,
} from './authEmail';

describe('auth email helpers', () => {
  it('sends the magic link with the configured redirect URL', async () => {
    const signInWithOtp = vi.fn().mockResolvedValue({ error: null });

    await sendMagicLinkWithTimeout(
      { auth: { signInWithOtp } } as any,
      'person@example.com',
      'http://127.0.0.1:5173/',
    );

    expect(signInWithOtp).toHaveBeenCalledWith({
      email: 'person@example.com',
      options: {
        emailRedirectTo: 'http://127.0.0.1:5173/',
      },
    });
  });

  it('uses a 60 second resend cooldown', () => {
    expect(SIGN_IN_COOLDOWN_SECONDS).toBe(60);
  });

  it('times out when Supabase does not respond', async () => {
    vi.useFakeTimers();
    const signInWithOtp = vi.fn(() => new Promise(() => {}));

    const request = sendMagicLinkWithTimeout(
      { auth: { signInWithOtp } } as any,
      'person@example.com',
      'http://127.0.0.1:5173/',
      100,
    );

    const expectation = expect(request).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(100);
    await expectation;
    vi.useRealTimers();
  });

  it('verifies an emailed OTP code', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });

    const result = await verifyEmailOtp(
      { auth: { verifyOtp } } as any,
      'person@example.com',
      '123456',
    );

    expect(verifyOtp).toHaveBeenCalledWith({
      email: 'person@example.com',
      token: '123456',
      type: 'email',
    });
    expect(result.data.user?.id).toBe('user-1');
  });
});
