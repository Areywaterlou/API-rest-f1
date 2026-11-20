import ClassementPilote from '../ClassementPilote.js';
import ClassementConstructeur from '../ClassementConstructeur.js';
import { collection } from '../utils/links.js';

const parPosition = (a, b) => a.position - b.position;

// GET /classements/pilotes
export const getClassementPilotes = (req, res, f1Data) => {
  const liste = [...f1Data.classementPilotes].sort(parPosition).map(c => new ClassementPilote(c));
  res.status(200).json(collection(liste, 'classementPilote', req.originalUrl));
};

// GET /classements/constructeurs
export const getClassementConstructeurs = (req, res, f1Data) => {
  const liste = [...f1Data.classementConstructeurs].sort(parPosition).map(c => new ClassementConstructeur(c));
  res.status(200).json(collection(liste, 'classementConstructeur', req.originalUrl));
};
