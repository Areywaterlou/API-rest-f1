import fs from 'fs';
import { Circuit, Equipe, Pilote /* ... */ } from '../models/index.js'; // adapte les chemins à ton src/

const raw = JSON.parse(fs.readFileSync(new URL('../../data.json', import.meta.url), 'utf8'));

export const store = {
  circuits: new Map(raw.circuits.map(o => [o.id, new Circuit(o)])),
  equipes:  new Map(raw.equipes.map(o => [o.id, new Equipe(o)])),
  pilotes:  new Map(raw.pilotes.map(o => [o.id, new Pilote(o)])),
  voitures: new Map(raw.voitures.map(o => [o.id, o])),
  grandsPrix: new Map(raw.grandsPrix.map(o => [o.id, o])),
  resultats: new Map(raw.resultats.map(o => [o.id, o])),
  classmentPilotes: new Map(raw.classementPilotes.map(o => [o.id, o])),
  classmentConstructeurs: new Map(raw.classementConstructeurs.map(o => [o.id, o])),
  bareme: raw.reglementationPoints.grandPrix,
};
