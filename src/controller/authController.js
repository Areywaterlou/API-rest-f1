import { sendError } from '../utils/errors.js';
import { jwtExpiresIn, signToken } from '../middleware/authMiddleware.js';

export function login(req, res) {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username || typeof password !== 'string' || !password) {
    return sendError(res, 400, 'Les champs username et password sont requis');
  }

  const expectedUsername = process.env.ADMIN_USERNAME || 'admin';
  const expectedPassword = process.env.ADMIN_PASSWORD || 'admin123';
  if (username !== expectedUsername || password !== expectedPassword) {
    return sendError(res, 401, 'Identifiants invalides');
  }

  return res.status(200).json({
    token: signToken(username),
    expiresIn: jwtExpiresIn,
    _links: {
      self: { href: '/auth/login', method: 'POST' },
      accueil: { href: '/' },
    },
  });
}
