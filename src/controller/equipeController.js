import Equipe from '../Equipe.js';

export const getAllEquipes = (req, res, f1Data) => {
  const equipes = (f1Data.equipes || []).map(e => new Equipe(e));
  res.status(200).json(equipes.map(e => e.toJSON()));
};

export const getEquipeById = (req, res, f1Data) => {
  const equipeId = req.params.id;
  const rawEquipe = (f1Data.equipes || []).find(e => e.id === equipeId);

  if (!rawEquipe) {
    return res.status(404).json({ error: "Équipe introuvable" });
  }

  const equipe = new Equipe(rawEquipe);
  res.status(200).json(equipe.toJSON());
};