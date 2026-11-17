export { default as Circuit } from './Circuit.js';
export { default as GrandPrix } from './GrandPrix.js';
export { default as Equipe } from './Equipe.js';
export { default as Voiture } from './Voiture.js';
export { default as Pilote } from './Pilote.js';
export { default as Resultat } from './Resultat.js';
export { default as ClassementPilote } from './ClassementPilote.js';
export { default as ClassementConstructeur } from './ClassementConstructeur.js';

import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getAllCircuits, getCircuitById } from './controllers/circuitController.js';
import { getAllEquipes, getEquipeById } from './controllers/equipeController.js';
import { getAllPilotes, getPiloteById, createPilote } from './controllers/piloteController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

app.use(express.json());

/**
 * Méthode pour charger le fichier des données
 */
let f1Data = {};
try {
  const dataPath = path.join(__dirname, '../data.json');
  const rawData = fs.readFileSync(dataPath, 'utf8');
  f1Data = JSON.parse(rawData);
  console.log("Données de data.json chargées avec succès !");
} catch (error) {
  console.error("Erreur lors de la lecture du fichier data.json :", error.message);
}
/**
 * Route principale
 */
app.get('/', (req, res) => {
  res.status(200).json({
    message: "Bienvenue sur l'API REST Formule 1",
    dataLoaded: Object.keys(f1Data).length > 0
  });
});

// Routes Pilotes
app.get('/pilotes', (req, res) => getAllPilotes(req, res, f1Data));
app.get('/pilotes/:id', (req, res) => getPiloteById(req, res, f1Data));
app.post('/pilotes', (req, res) => createPilote(req, res, f1Data));

// Routes Circuits
app.get('/circuits', (req, res) => getAllCircuits(req, res, f1Data));
app.get('/circuits/:id', (req, res) => getCircuitById(req, res, f1Data));

// Routes Équipes
app.get('/equipes', (req, res) => getAllEquipes(req, res, f1Data));
app.get('/equipes/:id', (req, res) => getEquipeById(req, res, f1Data));// Routes Pilotes
app.get('/pilotes', (req, res) => getAllPilotes(req, res, f1Data));
app.get('/pilotes/:id', (req, res) => getPiloteById(req, res, f1Data));

// Routes Circuits
app.get('/circuits', (req, res) => getAllCircuits(req, res, f1Data));
app.get('/circuits/:id', (req, res) => getCircuitById(req, res, f1Data));

// Routes Équipes
app.get('/equipes', (req, res) => getAllEquipes(req, res, f1Data));
app.get('/equipes/:id', (req, res) => getEquipeById(req, res, f1Data));

app.listen(port, () => {
  console.log(`Serveur F1 en écoute sur http://localhost:${port}`);
});