import express from 'express';
import { signToken, verifyPassword, safeEqual, getAuthSecret } from '../utils/security.js';
import { requireAuth, loginRateLimiter } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', loginRateLimiter(), (req, res) => {
  if (!getAuthSecret() || !process.env.AUTH_PASSWORD_HASH || !process.env.AUTH_EMAIL) {
    return res.status(503).json({
      success: false,
      code: 'AUTH_NOT_CONFIGURED',
      error: 'Authentication is not configured. Run "npm run auth:setup" in /server.',
    });
  }
  const { email = '', password = '' } = req.body || {};
  const emailOk = safeEqual(String(email).trim().toLowerCase(), process.env.AUTH_EMAIL.toLowerCase());
  // Always verify the hash so timing doesn't reveal whether the email matched.
  const passOk = verifyPassword(String(password), process.env.AUTH_PASSWORD_HASH);
  if (!emailOk || !passOk) {
    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }
  req.loginSucceeded?.();
  const ttl = Number(process.env.AUTH_SESSION_HOURS || 12) * 3600;
  const token = signToken({ sub: process.env.AUTH_EMAIL.toLowerCase() }, ttl);
  res.json({ success: true, token, user: { email: process.env.AUTH_EMAIL.toLowerCase() }, expiresIn: ttl });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.user });
});

export default router;

