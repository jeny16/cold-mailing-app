import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  encryptSecret,
  decryptSecret,
} from '../src/utils/security.js';

beforeAll(() => {
  process.env.AUTH_SECRET = 'x'.repeat(48);
  process.env.AUTH_EMAIL = 'owner@example.com';
  process.env.AUTH_PASSWORD_HASH = hashPassword('correct-horse-battery');
});

describe('security helpers', () => {
  it('verifies passwords', () => {
    const h = hashPassword('secret-password-1');
    expect(verifyPassword('secret-password-1', h)).toBe(true);
    expect(verifyPassword('wrong', h)).toBe(false);
  });

  it('rejects tampered and expired tokens', () => {
    const t = signToken({ sub: 'a@b.c' }, 60);
    expect(verifyToken(t)?.sub).toBe('a@b.c');
    expect(verifyToken(t.slice(0, -2) + 'xx')).toBeNull();
    expect(verifyToken(signToken({ sub: 'a' }, -10))).toBeNull();
  });

  it('round-trips vault encryption with random IVs', () => {
    const a = encryptSecret('p@ss');
    const b = encryptSecret('p@ss');
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe('p@ss');
  });
});

describe('API gate', () => {
  it('blocks unauthenticated requests, allows login + health', async () => {
    const { app } = await import('../src/app.js');
    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await request(app).get('/api/jobs')).status).toBe(401);
    expect((await request(app).get('/api/freelance/projects')).status).toBe(401);

    const bad = await request(app).post('/api/auth/login').send({ email: 'owner@example.com', password: 'nope' });
    expect(bad.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({ email: 'owner@example.com', password: 'correct-horse-battery' });
    expect(ok.status).toBe(200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${ok.body.token}`);
    expect(me.status).toBe(200);
  });
});
