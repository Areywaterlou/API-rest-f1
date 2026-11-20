import Pilote from '../Pilote.js';
import Resultat from '../Resultat.js';
import ClassementPilote from '../ClassementPilote.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict, unprocessable } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import {
  findById, existe, removeWhere, withoutLinks, replaceInPlace, renumeroter, created, memeTexte,
} from '../utils/helpers.js';

const NOT_FOUND = 'Pilote introuvable';
const equipeInconnue = (res, id) => unprocessable(res, `equipeId : l'équipe '${id}' n'existe pas`);
const numeroPris = (f1Data, numero, idAIgnorer) =>
  f1Data.pilotes.some(p => p.numero === numero && p.id !== idAIgnorer);
const messageNumero = numero => `Le numéro ${numero} est déjà utilisé par un autre pilote`;

// GET /pilotes?equipeId=&nationalite=
export const getAllPilotes = (req, res, f1Data) => {
  let pilotes = f1Data.pilotes;
  if (req.query.equipeId) pilotes = pilotes.filter(p => p.equipeId === req.query.equipeId);
  if (req.query.nationalite) pilotes = pilotes.filter(p => memeTexte(p.nationalite, req.query.nationalite));
  res.status(200).json(collection(pilotes.map(p => new Pilote(p)), 'pilote', req.originalUrl));
};

// GET /pilotes/:id
export const getPiloteById = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.pilote(new Pilote(raw)));
};

// POST /pilotes  (le pilote est aussi ajouté en fin de classement pilotes, avec 0 point)
export const createPilote = (req, res, f1Data) => {
  const erreurs = validators.pilote.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const pilote = new Pilote(withoutLinks(req.body));
  if (!existe(f1Data.equipes, pilote.equipeId)) return equipeInconnue(res, pilote.equipeId);
  if (existe(f1Data.pilotes, pilote.id)) return conflict(res, `Un pilote avec l'id '${pilote.id}' existe déjà`);
  if (numeroPris(f1Data, pilote.numero)) return conflict(res, messageNumero(pilote.numero));

  f1Data.pilotes.push(pilote.toJSON());
  f1Data.classementPilotes.push(new ClassementPilote({
    position: f1Data.classementPilotes.length + 1, piloteId: pilote.id, points: 0, victoires: 0, pole: 0,
  }).toJSON());
  created(res, `/pilotes/${pilote.id}`, represent.pilote(pilote));
};

// PUT /pilotes/:id
export const replacePilote = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.pilote.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const pilote = new Pilote({ id: raw.id, ...withoutLinks(req.body) });
  if (!existe(f1Data.equipes, pilote.equipeId)) return equipeInconnue(res, pilote.equipeId);
  if (numeroPris(f1Data, pilote.numero, raw.id)) return conflict(res, messageNumero(pilote.numero));
  replaceInPlace(raw, pilote.toJSON());
  res.status(200).json(represent.pilote(pilote));
};

// PATCH /pilotes/:id
export const updatePilote = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.pilote.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const pilote = new Pilote({ ...raw, ...withoutLinks(req.body) });
  if (!existe(f1Data.equipes, pilote.equipeId)) return equipeInconnue(res, pilote.equipeId);
  if (numeroPris(f1Data, pilote.numero, raw.id)) return conflict(res, messageNumero(pilote.numero));
  replaceInPlace(raw, pilote.toJSON());
  res.status(200).json(represent.pilote(pilote));
};

// DELETE /pilotes/:id  (409 s'il a des résultats ; retire le pilote du classement)
export const deletePilote = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  if (f1Data.resultats.some(r => r.piloteId === raw.id)) {
    return conflict(res, 'Suppression impossible : ce pilote a des résultats');
  }
  removeWhere(f1Data.pilotes, p => p.id === raw.id);
  removeWhere(f1Data.classementPilotes, c => c.piloteId === raw.id);
  renumeroter(f1Data.classementPilotes);
  res.status(204).end();
};

// GET /pilotes/:id/resultats  (triés par date de grand prix)
export const getResultatsDuPilote = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const dateDuGp = r => findById(f1Data.grandsPrix, r.grandPrixId)?.date ?? '';
  const liste = f1Data.resultats
    .filter(r => r.piloteId === raw.id)
    .sort((a, b) => dateDuGp(a).localeCompare(dateDuGp(b)))
    .map(r => new Resultat(r));
  res.status(200).json(collection(liste, 'resultat', req.originalUrl));
};

// GET /pilotes/:id/classement
export const getClassementDuPilote = (req, res, f1Data) => {
  const raw = findById(f1Data.pilotes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const entree = f1Data.classementPilotes.find(c => c.piloteId === raw.id);
  if (!entree) return notFound(res, "Ce pilote n'apparaît pas au classement pilotes");
  res.status(200).json(represent.classementPilote(new ClassementPilote(entree)));
};
