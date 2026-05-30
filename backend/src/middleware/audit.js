// Audit logging helpers.
//
// Two ways to use this:
//
//   1. Explicit (preferred for non-trivial actions):
//        const { logAudit } = require('../middleware/audit');
//        logAudit(req, 'prompt.approve', `AIPrompt:${id}`, { before, after, meta });
//
//   2. Middleware (auto-log every successful admin write, lightweight):
//        router.use(autoAudit('user'));   // applies to all routes under it
//      — captures method + url + req.user + result status, but no before/after.
//
// All writes are fire-and-forget — never block the response on log failure.

const AuditLog = require('../models/AuditLog');

function clientIp(req) {
  return (req.headers['x-forwarded-for']?.split(',')[0]?.trim()) || req.ip || req.socket?.remoteAddress || '';
}

async function logAudit(req, action, target, { before, after, meta } = {}) {
  try {
    if (!req.user) return;
    await AuditLog.create({
      admin: req.user._id,
      action,
      target,
      before,
      after,
      meta,
      ip: clientIp(req),
      userAgent: req.headers['user-agent']?.slice(0, 200),
    });
  } catch (e) {
    // Audit must never break the request
    console.warn('[audit] log failed:', e.message);
  }
}

// Lightweight catch-all middleware. Use as `router.use(autoAudit('prefix'))`
// in admin routers — it logs after the response is sent if the response
// was a 2xx and the method was not GET.
function autoAudit(prefix = 'admin') {
  return (req, res, next) => {
    if (req.method === 'GET') return next();
    res.on('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 300) return;
      // Build a generic action label from the path (best-effort)
      const action = `${prefix}.${req.method.toLowerCase()}`;
      logAudit(req, action, `${req.method} ${req.originalUrl}`, {
        meta: { params: req.params, body: redactBody(req.body) },
      });
    });
    next();
  };
}

// Strip likely-sensitive fields from request bodies before persisting
function redactBody(body) {
  if (!body || typeof body !== 'object') return body;
  const out = { ...body };
  for (const k of ['password', 'token', 'secret', 'apiKey', 'idDocumentUrl']) delete out[k];
  return out;
}

module.exports = { logAudit, autoAudit };
