import jwt from 'jsonwebtoken';

// À adapter ou à stocker dans une variable d'environnement (process.env.JWT_SECRET)
const SECRET_KEY = '';

export const verifyJWT = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: "Jeton d'authentification manquant (Unauthorized)" });
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Jeton invalide ou expiré (Forbidden)" });
    }
    
    req.user = user;
    next();
  });
};