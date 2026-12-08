import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import { notFoundHandler, errorHandler } from './utils/errors.js';
import { authMiddleware } from './middleware/authMiddleware.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import * as yaml from 'js-yaml';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

import * as accueil from './controller/accueilController.js';
import * as circuit from './controller/circuitController.js';
import * as equipe from './controller/equipeController.js';
import * as voiture from './controller/voitureController.js';
import * as pilote from './controller/piloteController.js';
import * as grandPrix from './controller/grandPrixController.js';
import * as resultat from './controller/resultatController.js';
import * as classement from './controller/classementController.js';
import * as auth from './controller/authController.js';

const PORT = process.env.PORT || 3000;

// --- Chargement des données en mémoire (une seule fois, au démarrage) ---
let f1Data;
try {
  f1Data = JSON.parse(fs.readFileSync(new URL('../data.json', import.meta.url), 'utf8'));
} catch (err) {
  console.error(`Impossible de charger data.json : ${err.message}`);
  process.exit(1);
}

const app = express();
app.use(express.json());
app.use('/ui', express.static(path.join(__dirname, '..', 'public')));

const specPath = path.join(__dirname, '..', 'openapi.yaml');
const specDocument = yaml.load(fs.readFileSync(specPath, 'utf8'));
app.get('/openapi.yaml', (req, res) => res.type('application/yaml').send(fs.readFileSync(specPath, 'utf8')));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(specDocument, { customSiteTitle: 'API Formule 1 – Documentation' }));

// Les contrôleurs reçoivent les données en 3e argument : (req, res, f1Data)
const h = controleur => (req, res) => controleur(req, res, f1Data);

// --- Routes ---
app.post('/auth/login', h(auth.login));
app.get('/', h(accueil.getAccueil));

// Circuits
app.get('/circuits', h(circuit.getAllCircuits));
app.post('/circuits', authMiddleware, h(circuit.createCircuit));
app.get('/circuits/:id', h(circuit.getCircuitById));
app.put('/circuits/:id', authMiddleware, h(circuit.replaceCircuit));
app.patch('/circuits/:id', authMiddleware, h(circuit.updateCircuit));
app.delete('/circuits/:id', authMiddleware, h(circuit.deleteCircuit));
app.get('/circuits/:id/grands-prix', h(circuit.getGrandsPrixDuCircuit));

// Équipes
app.get('/equipes', h(equipe.getAllEquipes));
app.post('/equipes', authMiddleware, h(equipe.createEquipe));
app.get('/equipes/:id', h(equipe.getEquipeById));
app.put('/equipes/:id', authMiddleware, h(equipe.replaceEquipe));
app.patch('/equipes/:id', authMiddleware, h(equipe.updateEquipe));
app.delete('/equipes/:id', authMiddleware, h(equipe.deleteEquipe));
app.get('/equipes/:id/pilotes', h(equipe.getPilotesDeLEquipe));
app.get('/equipes/:id/voitures', h(equipe.getVoituresDeLEquipe));
app.get('/equipes/:id/classement', h(equipe.getClassementDeLEquipe));

// Voitures
app.get('/voitures', h(voiture.getAllVoitures));
app.post('/voitures', authMiddleware, h(voiture.createVoiture));
app.get('/voitures/:id', h(voiture.getVoitureById));
app.put('/voitures/:id', authMiddleware, h(voiture.replaceVoiture));
app.patch('/voitures/:id', authMiddleware, h(voiture.updateVoiture));
app.delete('/voitures/:id', authMiddleware, h(voiture.deleteVoiture));

// Pilotes
app.get('/pilotes', h(pilote.getAllPilotes));
app.post('/pilotes', authMiddleware, h(pilote.createPilote));
app.get('/pilotes/:id', h(pilote.getPiloteById));
app.put('/pilotes/:id', authMiddleware, h(pilote.replacePilote));
app.patch('/pilotes/:id', authMiddleware, h(pilote.updatePilote));
app.delete('/pilotes/:id', authMiddleware, h(pilote.deletePilote));
app.get('/pilotes/:id/resultats', h(pilote.getResultatsDuPilote));
app.get('/pilotes/:id/classement', h(pilote.getClassementDuPilote));

// Grands prix
app.get('/grands-prix', h(grandPrix.getAllGrandsPrix));
app.post('/grands-prix', authMiddleware, h(grandPrix.createGrandPrix));
app.get('/grands-prix/:id', h(grandPrix.getGrandPrixById));
app.put('/grands-prix/:id', authMiddleware, h(grandPrix.replaceGrandPrix));
app.patch('/grands-prix/:id', authMiddleware, h(grandPrix.updateGrandPrix));
app.delete('/grands-prix/:id', authMiddleware, h(grandPrix.deleteGrandPrix));
app.get('/grands-prix/:id/resultats', h(grandPrix.getResultatsDuGrandPrix));
app.post('/grands-prix/:id/resultats', authMiddleware, h(resultat.createResultat));

// Résultats
app.get('/resultats', h(resultat.getAllResultats));
app.get('/resultats/:id', h(resultat.getResultatById));
app.put('/resultats/:id', authMiddleware, h(resultat.replaceResultat));
app.patch('/resultats/:id', authMiddleware, h(resultat.updateResultat));
app.delete('/resultats/:id', authMiddleware, h(resultat.deleteResultat));

// Classements (lecture seule)
app.get('/classements/pilotes', h(classement.getClassementPilotes));
app.get('/classements/constructeurs', h(classement.getClassementConstructeurs));

// --- Gestion des erreurs : toujours après les routes ---
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`API Formule 1 démarrée sur http://localhost:${PORT}`);
});
