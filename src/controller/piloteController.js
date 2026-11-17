import Pilote from '../Pilote.js';

/**
 * récupération des pilotes 
*/
export const getAllPilotes = (req, res, f1Data) => {
  const rawPilotes = f1Data.pilotes || [];
  
  const pilotes = rawPilotes.map(p => new Pilote(p));
  
  res.status(200).json(pilotes.map(p => p.toJSON()));
};

/**
 * Récupérer un pilote par son ID
 * @param {*} req 
 * @param {*} res 
 * @param {*} f1Data 
 * @returns 
 */
export const getPiloteById = (req, res, f1Data) => {
  const piloteId = req.params.id;
  const rawPilotes = f1Data.pilotes || [];
  
  const rawPilote = rawPilotes.find(p => p.id === piloteId);

  if (!rawPilote) {
    return res.status(404).json({ error: "Pilote introuvable" });
  }

  const pilote = new Pilote(rawPilote);
  
  res.status(200).json(pilote.toJSON());
};

// Créer un nouveau pilote
export const createPilote = (req, res, f1Data) => {
  const nouveauPiloteData = req.body;

  if (!nouveauPiloteData.id || !nouveauPiloteData.nom) {
    return res.status(400).json({ error: "Les champs 'id' et 'nom' sont obligatoires." });
  }

  const existe = (f1Data.pilotes || []).some(p => p.id === nouveauPiloteData.id);
  if (existe) {
    return res.status(409).json({ error: "Un pilote avec cet ID existe déjà." });
  }

  const nouveauPilote = new Pilote(nouveauPiloteData);

  f1Data.pilotes.push(nouveauPilote.toJSON());
  
  res.status(201).json({
    message: "Pilote créé avec succès !",
    pilote: nouveauPilote.toJSON()
  });
};