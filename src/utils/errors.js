// Réponses d'erreur conformes au schéma "Error" de l'OpenAPI : { code, message, details? }

export function sendError(res, code, message, details = []) {
  const body = { code, message };
  if (details.length > 0) body.details = details;
  return res.status(code).json(body);
}

export const badRequest = (res, details, message = 'Requête invalide') =>
  sendError(res, 400, message, details);

export const notFound = (res, message = 'Ressource introuvable') =>
  sendError(res, 404, message);

export const conflict = (res, message) => sendError(res, 409, message);

export const unprocessable = (res, message) => sendError(res, 422, message);

// --- Middlewares à brancher dans index.js, APRÈS toutes les routes ---

// Route inconnue -> 404 JSON
export function notFoundHandler(req, res) {
  return notFound(res, `Route inconnue : ${req.method} ${req.originalUrl}`);
}

// Erreurs levées par Express (4 arguments obligatoires pour être reconnu comme gestionnaire d'erreurs)
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  // JSON mal formé dans le corps de la requête
  if (err.type === 'entity.parse.failed') {
    return badRequest(res, [], 'Corps de requête : JSON mal formé');
  }
  console.error(err);
  return sendError(res, 500, 'Erreur interne du serveur');
}
