import GrandPrix from '../GrandPrix.js';
import Resultat from '../Resultat.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict, unprocessable } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import { findById, existe, removeWhere, withoutLinks, replaceInPlace, created } from '../utils/helpers.js';

const NOT_FOUND = 'Grand prix introuvable';
const circuitInconnu = (res, id) => unprocessable(res, `circuitId : le circuit '${id}' n'existe pas`);

// GET /grands-prix?circuitId=
export const getAllGrandsPrix = (req, res, f1Data) => {
  let liste = f1Data.grandsPrix;
  if (req.query.circuitId) liste = liste.filter(g => g.circuitId === req.query.circuitId);
  res.status(200).json(collection(liste.map(g => new GrandPrix(g)), 'grandPrix', req.originalUrl));
};

// GET /grands-prix/:id
export const getGrandPrixById = (req, res, f1Data) => {
  const raw = findById(f1Data.grandsPrix, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.grandPrix(new GrandPrix(raw)));
};

// POST /grands-prix
export const createGrandPrix = (req, res, f1Data) => {
  const erreurs = validators.grandPrix.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const gp = new GrandPrix(withoutLinks(req.body));
  if (!existe(f1Data.circuits, gp.circuitId)) return circuitInconnu(res, gp.circuitId);
  if (existe(f1Data.grandsPrix, gp.id)) return conflict(res, `Un grand prix avec l'id '${gp.id}' existe déjà`);

  f1Data.grandsPrix.push(gp.toJSON());
  created(res, `/grands-prix/${gp.id}`, represent.grandPrix(gp));
};

// PUT /grands-prix/:id
export const replaceGrandPrix = (req, res, f1Data) => {
  const raw = findById(f1Data.grandsPrix, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.grandPrix.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const gp = new GrandPrix({ id: raw.id, ...withoutLinks(req.body) });
  if (!existe(f1Data.circuits, gp.circuitId)) return circuitInconnu(res, gp.circuitId);
  replaceInPlace(raw, gp.toJSON());
  res.status(200).json(represent.grandPrix(gp));
};

// PATCH /grands-prix/:id
export const updateGrandPrix = (req, res, f1Data) => {
  const raw = findById(f1Data.grandsPrix, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.grandPrix.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const gp = new GrandPrix({ ...raw, ...withoutLinks(req.body) });
  if (!existe(f1Data.circuits, gp.circuitId)) return circuitInconnu(res, gp.circuitId);
  replaceInPlace(raw, gp.toJSON());
  res.status(200).json(represent.grandPrix(gp));
};

// DELETE /grands-prix/:id  (supprime aussi ses résultats)
export const deleteGrandPrix = (req, res, f1Data) => {
  const raw = findById(f1Data.grandsPrix, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  removeWhere(f1Data.resultats, r => r.grandPrixId === raw.id);
  removeWhere(f1Data.grandsPrix, g => g.id === raw.id);
  res.status(204).end();
};

// GET /grands-prix/:id/resultats  (triés par position, non classés à la fin)
export const getResultatsDuGrandPrix = (req, res, f1Data) => {
  const raw = findById(f1Data.grandsPrix, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const rang = r => (r.position ?? Infinity);
  const liste = f1Data.resultats
    .filter(r => r.grandPrixId === raw.id)
    .sort((a, b) => (rang(a) === rang(b) ? a.id.localeCompare(b.id) : rang(a) - rang(b)))
    .map(r => new Resultat(r));
  res.status(200).json(collection(liste, 'resultat', req.originalUrl));
};
