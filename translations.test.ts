import { describe, expect, it } from 'vitest';
import { translations } from './translations';

describe('login copy', () => {
  it('uses verification code wording instead of magic link wording', () => {
    expect(translations.en.sendMagicLink).toBe('Send verification code');
    expect(translations.en.rememberedEmailNote).toContain('code is verified');
    expect(translations.en.stepCode).toContain('6 digit');
    expect(translations.zh.sendMagicLink).toBe('发送验证码');
  });
});
