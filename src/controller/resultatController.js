import Resultat from '../Resultat.js';
import { validators } from '../utils/validate.js';
import { badRequest, notFound, conflict, unprocessable } from '../utils/errors.js';
import { represent, collection } from '../utils/links.js';
import { findById, existe, removeWhere, replaceInPlace, withoutLinks, created } from '../utils/helpers.js';

const NOT_FOUND = 'Résultat introuvable';

// Points d'après la position et le barème de la saison (data.json : reglementationPoints.grandPrix)
const calculerPoints = (position, f1Data) => {
  const bareme = f1Data.reglementationPoints.grandPrix;
  return position != null && position <= bareme.length ? bareme[position - 1] : 0;
};

// Cohérence interne d'un résultat (400)
function erreursDeCoherence({ statut, position, meilleurTour }) {
  const erreurs = [];
  if (statut === 'classe' && position == null) erreurs.push('position : obligatoire quand statut = classe');
  if ((statut === 'NC' || statut === 'DNS') && position != null) erreurs.push(`position : doit être null quand statut = ${statut}`);
  if (statut === 'DNS' && meilleurTour) erreurs.push('meilleurTour : impossible pour un pilote non partant (DNS)');
  return erreurs;
}

// Conflits avec les autres résultats du même grand prix (409). Renvoie un message ou null.
function conflitAvecAutres(r, f1Data) {
  const autres = f1Data.resultats.filter(x => x.grandPrixId === r.grandPrixId && x.id !== r.id);
  if (r.position != null && autres.some(x => x.position === r.position)) {
    return `La position ${r.position} est déjà attribuée dans ce grand prix`;
  }
  if (r.meilleurTour && autres.some(x => x.meilleurTour)) {
    return 'Un autre pilote a déjà le meilleur tour dans ce grand prix';
  }
  return null;
}

// GET /resultats?grandPrixId=&piloteId=
export const getAllResultats = (req, res, f1Data) => {
  let liste = f1Data.resultats;
  if (req.query.grandPrixId) liste = liste.filter(r => r.grandPrixId === req.query.grandPrixId);
  if (req.query.piloteId) liste = liste.filter(r => r.piloteId === req.query.piloteId);
  res.status(200).json(collection(liste.map(r => new Resultat(r)), 'resultat', req.originalUrl));
};

// GET /resultats/:id
export const getResultatById = (req, res, f1Data) => {
  const raw = findById(f1Data.resultats, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  res.status(200).json(represent.resultat(new Resultat(raw)));
};

// POST /grands-prix/:id/resultats
export const createResultat = (req, res, f1Data) => {
  const gp = findById(f1Data.grandsPrix, req.params.id);
  if (!gp) return notFound(res, 'Grand prix introuvable');

  const erreurs = validators.resultat.create(req.body);
  if (erreurs.length) return badRequest(res, erreurs);
  const { piloteId, position = null, statut, meilleurTour } = withoutLinks(req.body);
  const coherence = erreursDeCoherence({ statut, position, meilleurTour });
  if (coherence.length) return badRequest(res, coherence);

  if (!existe(f1Data.pilotes, piloteId)) return unprocessable(res, `piloteId : le pilote '${piloteId}' n'existe pas`);

  const id = `${gp.id}-${piloteId}`;
  if (existe(f1Data.resultats, id)) return conflict(res, 'Ce pilote a déjà un résultat dans ce grand prix');

  const resultat = new Resultat({
    id, grandPrixId: gp.id, piloteId, position, statut, points: calculerPoints(position, f1Data), meilleurTour,
  });
  const message = conflitAvecAutres(resultat, f1Data);
  if (message) return conflict(res, message);

  f1Data.resultats.push(resultat.toJSON());
  created(res, `/resultats/${id}`, represent.resultat(resultat));
};

// Logique commune à PUT et PATCH : l'état final est validé, puis enregistré
function enregistrer(res, f1Data, raw, nouvelEtat) {
  const coherence = erreursDeCoherence(nouvelEtat);
  if (coherence.length) return badRequest(res, coherence);

  const resultat = new Resultat({ ...raw, ...nouvelEtat, points: calculerPoints(nouvelEtat.position, f1Data) });
  const message = conflitAvecAutres(resultat, f1Data);
  if (message) return conflict(res, message);

  replaceInPlace(raw, resultat.toJSON());
  res.status(200).json(represent.resultat(resultat));
}

// PUT /resultats/:id  (grandPrixId et piloteId ne changent jamais)
export const replaceResultat = (req, res, f1Data) => {
  const raw = findById(f1Data.resultats, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.resultat.replace(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const { position = null, statut, meilleurTour } = withoutLinks(req.body);
  enregistrer(res, f1Data, raw, { position, statut, meilleurTour });
};

// PATCH /resultats/:id
export const updateResultat = (req, res, f1Data) => {
  const raw = findById(f1Data.resultats, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  const erreurs = validators.resultat.patch(req.body);
  if (erreurs.length) return badRequest(res, erreurs);

  const { position, statut, meilleurTour } = { ...raw, ...withoutLinks(req.body) };
  enregistrer(res, f1Data, raw, { position, statut, meilleurTour });
};

// DELETE /resultats/:id
export const deleteResultat = (req, res, f1Data) => {
  const raw = findById(f1Data.resultats, req.params.id);
  if (!raw) return notFound(res, NOT_FOUND);
  removeWhere(f1Data.resultats, r => r.id === raw.id);
  res.status(204).end();
};
