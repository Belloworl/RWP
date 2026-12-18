import { describe, expect, it } from 'vitest';
import { hashPassword, hashResetToken, newResetToken, verifyPassword } from '../src/passwords.js';

describe('пароли', () => {
  it('принимает верный пароль и отклоняет неверный', async () => {
    const stored = await hashPassword('printdesk-demo');
    expect(await verifyPassword('printdesk-demo', stored)).toBe(true);
    expect(await verifyPassword('printdesk-demO', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('не хранит пароль в открытом виде и солит каждый хеш', async () => {
    const first = await hashPassword('одинаковый пароль');
    const second = await hashPassword('одинаковый пароль');
    expect(first).not.toContain('одинаковый пароль');
    expect(first).not.toBe(second);
    expect(first.startsWith('scrypt$')).toBe(true);
  });

  it('отклоняет повреждённую или чужую запись вместо ошибки', async () => {
    expect(await verifyPassword('x', '')).toBe(false);
    expect(await verifyPassword('x', 'plain-text-password')).toBe(false);
    expect(await verifyPassword('x', 'bcrypt$abc$def')).toBe(false);
  });
});

describe('токены сброса пароля', () => {
  it('создаёт длинные неповторяющиеся токены', () => {
    const tokens = new Set(Array.from({ length: 50 }, newResetToken));
    expect(tokens.size).toBe(50);
    expect([...tokens][0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('хеширует токен детерминированно и не возвращает его самого', () => {
    const token = newResetToken();
    expect(hashResetToken(token)).toBe(hashResetToken(token));
    expect(hashResetToken(token)).not.toBe(token);
    expect(hashResetToken(token)).not.toBe(hashResetToken(newResetToken()));
  });
});
