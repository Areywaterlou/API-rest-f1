// Scénario de test de l'API. Serveur lancé avant (npm start), puis : node test/scenario.js
// Variable optionnelle : BASE=http://localhost:3000
const BASE = process.env.BASE || 'http://localhost:3000';
let ok = 0, ko = 0;

async function call(method, path, body, raw = false) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : (raw ? body : JSON.stringify(body)),
  });
  const texte = await res.text();
  let json = null;
  try { json = texte ? JSON.parse(texte) : null; } catch { /* corps non JSON */ }
  return { status: res.status, body: json, location: res.headers.get('location') };
}

function check(nom, condition, detail = '') {
  if (condition) { ok++; console.log(`  ✓ ${nom}`); }
  else { ko++; console.log(`  ✗ ${nom} ${detail}`); }
}
const code = (nom, r, attendu) => check(`${nom} → ${attendu}`, r.status === attendu, `(obtenu ${r.status} ${JSON.stringify(r.body)})`);

console.log('\n== Accueil et HATEOAS');
let r = await call('GET', '/');
code('GET /', r, 200);
check('liens vers toutes les collections', ['circuits','equipes','voitures','pilotes','grandsPrix','resultats','classementPilotes','classementConstructeurs'].every(k => r.body._links[k]));
// navigation : on suit chaque lien de l'accueil
for (const [rel, l] of Object.entries(r.body._links)) {
  if (rel === 'self') continue;
  const s = await call('GET', l.href);
  check(`suivre ${rel} (${l.href})`, s.status === 200 && s.body.items && typeof s.body.total === 'number');
}

console.log('\n== Circuits');
r = await call('GET', '/circuits'); code('GET /circuits', r, 200); check('23 circuits', r.body.total === 23);
r = await call('GET', '/circuits?pays=espagne'); check('filtre ?pays= insensible à la casse', r.body.total === 2);
r = await call('GET', '/circuits/zzz'); code('circuit inconnu', r, 404);
check('erreur au format {code,message}', r.body.code === 404 && typeof r.body.message === 'string');
r = await call('POST', '/circuits', { id: 'Mauvais Id', nom: 'x' }); code('POST invalide', r, 400);
check('détails de validation', Array.isArray(r.body.details) && r.body.details.length >= 4);
r = await call('POST', '/circuits', { id: 'test_circuit', nom: 'Circuit test', pays: 'France', longueurKm: 4.2, tours: 60 });
code('POST valide', r, 201); check('en-tête Location', r.location === '/circuits/test_circuit');
check('_links dans la réponse', r.body._links.self.href === '/circuits/test_circuit');
r = await call('POST', '/circuits', { id: 'test_circuit', nom: 'Circuit test', pays: 'France', longueurKm: 4.2, tours: 60 }); code('POST doublon', r, 409);
r = await call('PUT', '/circuits/test_circuit', { nom: 'Circuit test 2', pays: 'France', longueurKm: 5, tours: 50 }); code('PUT', r, 200); check('PUT remplace', r.body.nom === 'Circuit test 2' && r.body.tours === 50);
r = await call('PUT', '/circuits/test_circuit', { id: 'autre', nom: 'a', pays: 'b', longueurKm: 5, tours: 50 }); code('PUT avec id (non modifiable)', r, 400);
r = await call('PATCH', '/circuits/test_circuit', { tours: 61 }); code('PATCH', r, 200); check('PATCH partiel', r.body.tours === 61 && r.body.nom === 'Circuit test 2');
r = await call('PATCH', '/circuits/test_circuit', {}); code('PATCH vide', r, 400);
r = await call('PATCH', '/circuits/test_circuit', { tours: -3 }); code('PATCH valeur invalide', r, 400);
r = await call('PATCH', '/circuits/zzz', { tours: 3 }); code('PATCH circuit inconnu', r, 404);
r = await call('DELETE', '/circuits/monaco'); code('DELETE circuit utilisé par un GP', r, 409);
r = await call('DELETE', '/circuits/test_circuit'); code('DELETE circuit libre', r, 204);
r = await call('GET', '/circuits/test_circuit'); code('GET après suppression', r, 404);
r = await call('GET', '/circuits/monaco/grands-prix'); check('GP du circuit', r.status === 200 && r.body.total === 1 && r.body.items[0].id === 'gp-monaco-2026');

console.log('\n== Équipes, voitures, pilotes');
r = await call('POST', '/equipes', { id: 'test_team', nom: 'Test Team', pays: 'France', directeur: 'X', annee: 2026 }); code('POST équipe', r, 201);
r = await call('GET', '/equipes/test_team/classement'); check('équipe ajoutée au classement (0 pt, dernière)', r.status === 200 && r.body.position === 12 && r.body.points === 0);
r = await call('POST', '/voitures', { id: 'v-bad', modele: 'M', moteur: 'E', equipeId: 'nope' }); code('voiture : équipe inconnue', r, 422);
r = await call('POST', '/voitures', { id: 'v-test', modele: 'M', moteur: 'E', equipeId: 'test_team' }); code('POST voiture', r, 201);
r = await call('POST', '/pilotes', { id: 'p-bad', nom: 'N', prenom: 'P', numero: 70, nationalite: 'F', equipeId: 'nope' }); code('pilote : équipe inconnue', r, 422);
r = await call('POST', '/pilotes', { id: 'p-dup', nom: 'N', prenom: 'P', numero: 16, nationalite: 'F', equipeId: 'test_team' }); code('pilote : numéro déjà pris', r, 409);
r = await call('POST', '/pilotes', { id: 'p-test', nom: 'N', prenom: 'P', numero: 70, nationalite: 'Française', equipeId: 'test_team' }); code('POST pilote', r, 201);
r = await call('GET', '/pilotes/p-test/classement'); check('pilote ajouté au classement', r.status === 200 && r.body.position === 25);
r = await call('PATCH', '/pilotes/p-test', { numero: 16 }); code('PATCH numéro déjà pris', r, 409);
r = await call('PATCH', '/pilotes/p-test', { numero: 71 }); code('PATCH numéro libre', r, 200);
r = await call('PUT', '/pilotes/p-test', { nom: 'N', prenom: 'P', numero: 71, nationalite: 'Française', equipeId: 'nope' }); code('PUT équipe inconnue', r, 422);
r = await call('GET', '/equipes/test_team/pilotes'); check('pilotes de l\'équipe', r.body.total === 1);
r = await call('GET', '/equipes/test_team/voitures'); check('voitures de l\'équipe', r.body.total === 1);
r = await call('DELETE', '/equipes/test_team'); code('DELETE équipe avec pilotes/voitures', r, 409);
r = await call('DELETE', '/pilotes/p-test'); code('DELETE pilote sans résultat', r, 204);
r = await call('DELETE', '/voitures/v-test'); code('DELETE voiture', r, 204);
r = await call('DELETE', '/equipes/test_team'); code('DELETE équipe vide', r, 204);
r = await call('GET', '/classements/constructeurs'); check('classement constructeurs revenu à 11 lignes', r.body.total === 11 && r.body.items.at(-1).position === 11);
r = await call('GET', '/classements/pilotes'); check('classement pilotes revenu à 24 lignes', r.body.total === 24 && r.body.items[0].piloteId === 'antonelli');
r = await call('DELETE', '/pilotes/leclerc'); code('DELETE pilote avec résultats', r, 409);
r = await call('GET', '/pilotes/leclerc/resultats'); check('20 résultats de Leclerc, triés par date', r.body.total === 20 && r.body.items[0].grandPrixId === 'gp-australia-2026' && r.body.items.at(-1).grandPrixId === 'gp-sao-paulo-2026');
r = await call('GET', '/pilotes?equipeId=ferrari&nationalite=britannique'); check('filtres combinés', r.body.total === 1 && r.body.items[0].id === 'hamilton');

console.log('\n== Grands prix et résultats');
r = await call('POST', '/grands-prix', { id: 'gp-test', nom: 'GP test', date: '2026-12-31', circuitId: 'nope' }); code('GP : circuit inconnu', r, 422);
r = await call('POST', '/grands-prix', { id: 'gp-test', nom: 'GP test', date: '2026-12-31', circuitId: 'albert_park' }); code('POST GP', r, 201);
r = await call('GET', '/grands-prix/gp-sao-paulo-2026/resultats'); check('22 résultats triés (vainqueur d\'abord, non classés à la fin)', r.body.total === 22 && r.body.items[0].piloteId === 'norris' && r.body.items.at(-1).position === null);
r = await call('GET', '/grands-prix/zzz/resultats'); code('résultats d\'un GP inconnu', r, 404);
r = await call('POST', '/grands-prix/zzz/resultats', { piloteId: 'norris', position: 1, statut: 'classe', meilleurTour: false }); code('POST résultat sur GP inconnu', r, 404);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'norris', position: null, statut: 'classe', meilleurTour: false }); code('classe sans position', r, 400);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'norris', position: 3, statut: 'DNS', meilleurTour: false }); code('DNS avec position', r, 400);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'inconnu', position: 1, statut: 'classe', meilleurTour: false }); code('pilote inconnu', r, 422);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'norris', position: 1, statut: 'classe', meilleurTour: true });
code('POST résultat', r, 201); check('points calculés (25) et id composé', r.body.points === 25 && r.body.id === 'gp-test-norris');
check('liens du résultat', r.body._links.grandPrix.href === '/grands-prix/gp-test' && r.body._links.pilote.href === '/pilotes/norris');
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'norris', position: 2, statut: 'classe', meilleurTour: false }); code('même pilote deux fois', r, 409);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'piastri', position: 1, statut: 'classe', meilleurTour: false }); code('position déjà prise', r, 409);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'piastri', position: 2, statut: 'classe', meilleurTour: true }); code('deuxième meilleur tour', r, 409);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'piastri', position: 11, statut: 'classe', meilleurTour: false }); code('POST hors points', r, 201); check('points = 0 au-delà du 10e', r.body.points === 0);
r = await call('POST', '/grands-prix/gp-test/resultats', { piloteId: 'leclerc', statut: 'DNF', meilleurTour: false }); code('POST abandon sans position', r, 201); check('position null', r.body.position === null);
r = await call('PATCH', '/resultats/gp-test-piastri', { position: 2 }); code('PATCH position', r, 200); check('points recalculés (18)', r.body.points === 18);
r = await call('PATCH', '/resultats/gp-test-piastri', { position: 1 }); code('PATCH vers position prise', r, 409);
r = await call('PATCH', '/resultats/gp-test-piastri', { piloteId: 'verstappen' }); code('PATCH piloteId interdit', r, 400);
r = await call('PUT', '/resultats/gp-test-piastri', { position: 3, statut: 'classe', meilleurTour: false }); code('PUT', r, 200); check('points (15)', r.body.points === 15);
r = await call('GET', '/resultats?grandPrixId=gp-test'); check('filtre ?grandPrixId=', r.body.total === 3);
r = await call('GET', '/resultats/gp-test-norris'); code('GET résultat', r, 200);
r = await call('DELETE', '/grands-prix/gp-test'); code('DELETE GP (cascade)', r, 204);
r = await call('GET', '/resultats?grandPrixId=gp-test'); check('résultats supprimés avec le GP', r.body.total === 0);
r = await call('GET', '/resultats'); check('440 résultats d\'origine intacts', r.body.total === 440);

console.log('\n== Erreurs générales');
r = await call('GET', '/nimportequoi'); code('route inconnue', r, 404); check('404 en JSON', r.body?.code === 404);
r = await call('POST', '/circuits', '{ pas du json', true); code('JSON mal formé', r, 400);
r = await call('POST', '/circuits'); code('corps absent', r, 400);

console.log(`\n${ok} tests réussis, ${ko} échoués`);
process.exit(ko ? 1 : 0);
