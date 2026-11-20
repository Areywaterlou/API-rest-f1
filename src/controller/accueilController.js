import { accueil } from '../utils/links.js';

// GET /  (point d'entrée HATEOAS)
export const getAccueil = (req, res, f1Data) => {
  res.status(200).json(accueil(f1Data.saison));
};
