import { verifyToken, getAuthSecret } from '../utils/security.js';

/** Blocks every request that doesn't carry a valid owner session token. */
export function requireAuth(req, res, next) {
  if (!getAuthSecret() || !process.env.AUTH_PASSWORD_HASH) {
    return res.status(503).json({
      success: false,
      code: 'AUTH_NOT_CONFIGURED',
      error: 'Authentication is not configured. Run "npm run auth:setup" in /server.',
    });
  }
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ success: false, code: 'UNAUTHORIZED', error: 'Authentication required' });
  }
  req.user = { email: payload.sub };
  next();
}

/** Tiny in-memory limiter (per IP) used on the login endpoint. */
export function loginRateLimiter({ windowMs = 15 * 60 * 1000, max = 8 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const entry = hits.get(key) || { count: 0, reset: now + windowMs };
    if (entry.reset < now) {
      entry.count = 0;
      entry.reset = now + windowMs;
    }
    if (entry.count >= max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ success: false, error: 'Too many login attempts. Try again later.' });
    }
    entry.count += 1;
    hits.set(key, entry);
    req.loginSucceeded = () => hits.delete(key);
    next();
  };
}

