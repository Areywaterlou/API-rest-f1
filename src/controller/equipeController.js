import Equipe from '../Equipe.js';
import Pilote from '../Pilote.js';
import Voiture from '../Voiture.js';
import ClassementConstructeur from '../ClassementConstructeur.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import {
  findById, existe, removeWhere, withoutLinks, replaceInPlace, renumeroter, created, memeTexte,
} from '../utils/helpers.js';

const NOT_FOUND = 'Équipe introuvable';

// GET /equipes?pays=
export const getAllEquipes = (req, res, f1Data) => {
  let equipes = f1Data.equipes;
  if (req.query.pays) equipes = equipes.filter(e => memeTexte(e.pays, req.query.pays));
  res.status(200).json(collection(equipes.map(e => new Equipe(e)), 'equipe', req.originalUrl));
};

// GET /equipes/:id
export const getEquipeById = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.equipe(new Equipe(raw)));
};

// POST /equipes  (l'équipe est aussi ajoutée en fin de classement constructeurs, avec 0 point)
export const createEquipe = (req, res, f1Data) => {
  const erreurs = validators.equipe.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const equipe = new Equipe(withoutLinks(req.body));
  if (existe(f1Data.equipes, equipe.id)) return conflict(res, `Une équipe avec l'id '${equipe.id}' existe déjà`);

  f1Data.equipes.push(equipe.toJSON());
  f1Data.classementConstructeurs.push(new ClassementConstructeur({
    position: f1Data.classementConstructeurs.length + 1, equipeId: equipe.id, points: 0, victoires: 0,
  }).toJSON());
  created(res, `/equipes/${equipe.id}`, represent.equipe(equipe));
};

// PUT /equipes/:id
export const replaceEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.equipe.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const equipe = new Equipe({ id: raw.id, ...withoutLinks(req.body) });
  replaceInPlace(raw, equipe.toJSON());
  res.status(200).json(represent.equipe(equipe));
};

// PATCH /equipes/:id
export const updateEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.equipe.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const equipe = new Equipe({ ...raw, ...withoutLinks(req.body) });
  replaceInPlace(raw, equipe.toJSON());
  res.status(200).json(represent.equipe(equipe));
};

// DELETE /equipes/:id  (409 s'il reste des pilotes ou des voitures ; retire l'équipe du classement)
export const deleteEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  if (f1Data.pilotes.some(p => p.equipeId === raw.id) || f1Data.voitures.some(v => v.equipeId === raw.id)) {
    return conflict(res, "Suppression impossible : l'équipe a encore des pilotes ou des voitures");
  }
  removeWhere(f1Data.equipes, e => e.id === raw.id);
  removeWhere(f1Data.classementConstructeurs, c => c.equipeId === raw.id);
  renumeroter(f1Data.classementConstructeurs);
  res.status(204).end();
};

// GET /equipes/:id/pilotes
export const getPilotesDeLEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const liste = f1Data.pilotes.filter(p => p.equipeId === raw.id).map(p => new Pilote(p));
  res.status(200).json(collection(liste, 'pilote', req.originalUrl));
};

// GET /equipes/:id/voitures
export const getVoituresDeLEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const liste = f1Data.voitures.filter(v => v.equipeId === raw.id).map(v => new Voiture(v));
  res.status(200).json(collection(liste, 'voiture', req.originalUrl));
};

// GET /equipes/:id/classement
export const getClassementDeLEquipe = (req, res, f1Data) => {
  const raw = findById(f1Data.equipes, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const entree = f1Data.classementConstructeurs.find(c => c.equipeId === raw.id);
  if (!entree) return notFound(res, "Cette équipe n'apparaît pas au classement constructeurs");
  res.status(200).json(represent.classementConstructeur(new ClassementConstructeur(entree)));
};
