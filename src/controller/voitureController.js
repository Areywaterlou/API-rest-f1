import Voiture from '../Voiture.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict, unprocessable } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import { findById, existe, removeWhere, withoutLinks, replaceInPlace, created } from '../utils/helpers.js';

const NOT_FOUND = 'Voiture introuvable';
const equipeInconnue = (res, id) => unprocessable(res, `equipeId : l'équipe '${id}' n'existe pas`);

// GET /voitures?equipeId=
export const getAllVoitures = (req, res, f1Data) => {
  let voitures = f1Data.voitures;
  if (req.query.equipeId) voitures = voitures.filter(v => v.equipeId === req.query.equipeId);
  res.status(200).json(collection(voitures.map(v => new Voiture(v)), 'voiture', req.originalUrl));
};

// GET /voitures/:id
export const getVoitureById = (req, res, f1Data) => {
  const raw = findById(f1Data.voitures, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.voiture(new Voiture(raw)));
};

// POST /voitures
export const createVoiture = (req, res, f1Data) => {
  const erreurs = validators.voiture.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const voiture = new Voiture(withoutLinks(req.body));
  if (!existe(f1Data.equipes, voiture.equipeId)) return equipeInconnue(res, voiture.equipeId);
  if (existe(f1Data.voitures, voiture.id)) return conflict(res, `Une voiture avec l'id '${voiture.id}' existe déjà`);

  f1Data.voitures.push(voiture.toJSON());
  created(res, `/voitures/${voiture.id}`, represent.voiture(voiture));
};

// PUT /voitures/:id
export const replaceVoiture = (req, res, f1Data) => {
  const raw = findById(f1Data.voitures, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.voiture.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const voiture = new Voiture({ id: raw.id, ...withoutLinks(req.body) });
  if (!existe(f1Data.equipes, voiture.equipeId)) return equipeInconnue(res, voiture.equipeId);
  replaceInPlace(raw, voiture.toJSON());
  res.status(200).json(represent.voiture(voiture));
};

// PATCH /voitures/:id
export const updateVoiture = (req, res, f1Data) => {
  const raw = findById(f1Data.voitures, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.voiture.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const voiture = new Voiture({ ...raw, ...withoutLinks(req.body) });
  if (!existe(f1Data.equipes, voiture.equipeId)) return equipeInconnue(res, voiture.equipeId);
  replaceInPlace(raw, voiture.toJSON());
  res.status(200).json(represent.voiture(voiture));
};

// DELETE /voitures/:id
export const deleteVoiture = (req, res, f1Data) => {
  const raw = findById(f1Data.voitures, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  removeWhere(f1Data.voitures, v => v.id === raw.id);
  res.status(204).end();
};
