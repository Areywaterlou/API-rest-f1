import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { sendError } from '../utils/errors.js';

const jwtSecret = process.env.JWT_SECRET || randomBytes(32).toString('hex');

export const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';

export function signToken(username) {
  return jwt.sign({ sub: username }, jwtSecret, { expiresIn: jwtExpiresIn });
}

export function authMiddleware(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);

  if (!match) return sendError(res, 401, 'Authentification requise');

  try {
    const user = jwt.verify(match[1], jwtSecret);
    if (typeof user !== 'object' || typeof user.sub !== 'string') {
      return sendError(res, 401, 'Jeton invalide ou expiré');
    }
    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return sendError(res, 401, 'Jeton invalide ou expiré');
    }
    return next(error);
  }
}
