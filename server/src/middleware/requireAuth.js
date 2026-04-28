const { verifyAccessToken } = require('../utils/jwt');
const { AuthError } = require('../utils/errors');

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AuthError());
  }
  const token = header.slice(7);
  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(new AuthError('Token inválido ou expirado'));
  }
}

module.exports = requireAuth;
