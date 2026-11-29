const { verifyToken } = require('../utils/auth');

function readUser(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  const data = match ? verifyToken(match[1].trim()) : null;
  return data ? { id: data.sub } : null;
}

function requireAuth(req, res, next) {
  const user = readUser(req);
  if (!user) {
    return res.status(401).json({ message: 'Please log in to continue' });
  }
  req.user = user;
  next();
}

function optionalAuth(req, res, next) {
  req.user = readUser(req);
  next();
}

module.exports = { requireAuth, optionalAuth };
