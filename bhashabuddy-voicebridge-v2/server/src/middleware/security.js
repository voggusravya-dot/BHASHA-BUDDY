const crypto = require('crypto');
const { getDb } = require('../db/database');

// Sliding-window in-memory rate limiter to protect against rapid API polling / abuse
function createRateLimiter({ windowMs = 60_000, maxRequests = 120 } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || req.headers['x-forwarded-for'] || 'local';
    const now = Date.now();
    const record = hits.get(key) || [];
    const recent = record.filter((ts) => now - ts < windowMs);

    if (recent.length >= maxRequests) {
      return res.status(429).json({
        error: 'TooManyRequests',
        message: 'Rate limit exceeded. Please wait briefly before making more requests.',
        retryAfterSeconds: Math.ceil(windowMs / 1000)
      });
    }

    recent.push(now);
    hits.set(key, recent);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(maxRequests - recent.length));
    next();
  };
}

// Security headers middleware
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

// Input sanitizer to prevent script injection or oversized payloads
function sanitizeText(value, maxLen = 120) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

// Token-based Session Authentication (supports Guest/Demo token + named student login)
function authenticateSession(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : (req.headers['x-session-token'] || 'bb_demo_token_2026').trim();

  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE session_token = ?').get(token);

  if (!user) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired student session token. Please sign in again.'
    });
  }

  req.user = user;
  next();
}

function generateSessionToken() {
  return 'bb_' + crypto.randomBytes(18).toString('hex');
}

module.exports = {
  createRateLimiter,
  securityHeaders,
  sanitizeText,
  authenticateSession,
  generateSessionToken
};
