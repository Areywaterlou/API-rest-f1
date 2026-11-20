import Circuit from '../Circuit.js';
import GrandPrix from '../GrandPrix.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import { findById, existe, removeWhere, withoutLinks, replaceInPlace, created, memeTexte } from '../utils/helpers.js';

const NOT_FOUND = 'Circuit introuvable';

// GET /circuits?pays=
export const getAllCircuits = (req, res, f1Data) => {
  let circuits = f1Data.circuits;
  if (req.query.pays) circuits = circuits.filter(c => memeTexte(c.pays, req.query.pays));
  res.status(200).json(collection(circuits.map(c => new Circuit(c)), 'circuit', req.originalUrl));
};

// GET /circuits/:id
export const getCircuitById = (req, res, f1Data) => {
  const raw = findById(f1Data.circuits, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.circuit(new Circuit(raw)));
};

// POST /circuits
export const createCircuit = (req, res, f1Data) => {
  const erreurs = validators.circuit.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const circuit = new Circuit(withoutLinks(req.body));
  if (existe(f1Data.circuits, circuit.id)) return conflict(res, `Un circuit avec l'id '${circuit.id}' existe déjà`);

  f1Data.circuits.push(circuit.toJSON());
  created(res, `/circuits/${circuit.id}`, represent.circuit(circuit));
};

// PUT /circuits/:id
export const replaceCircuit = (req, res, f1Data) => {
  const raw = findById(f1Data.circuits, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.circuit.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const circuit = new Circuit({ id: raw.id, ...withoutLinks(req.body) });
  replaceInPlace(raw, circuit.toJSON());
  res.status(200).json(represent.circuit(circuit));
};

// PATCH /circuits/:id
export const updateCircuit = (req, res, f1Data) => {
  const raw = findById(f1Data.circuits, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.circuit.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const circuit = new Circuit({ ...raw, ...withoutLinks(req.body) });
  replaceInPlace(raw, circuit.toJSON());
  res.status(200).json(represent.circuit(circuit));
};

// DELETE /circuits/:id  (409 si un grand prix utilise le circuit)
export const deleteCircuit = (req, res, f1Data) => {
  const raw = findById(f1Data.circuits, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  if (f1Data.grandsPrix.some(g => g.circuitId === raw.id)) {
    return conflict(res, 'Suppression impossible : des grands prix utilisent ce circuit');
  }
  removeWhere(f1Data.circuits, c => c.id === raw.id);
  res.status(204).end();
};

// GET /circuits/:id/grands-prix
export const getGrandsPrixDuCircuit = (req, res, f1Data) => {
  const raw = findById(f1Data.circuits, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const liste = f1Data.grandsPrix.filter(g => g.circuitId === raw.id).map(g => new GrandPrix(g));
  res.status(200).json(collection(liste, 'grandPrix', req.originalUrl));
};
