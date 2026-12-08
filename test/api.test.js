// Tests d'intégration de l'API Formule 1.
// Aucune dépendance : on utilise le lanceur de tests intégré à Node (node:test) et fetch.
//
//   npm test
//
// Comportement :
//   - si BASE_URL est défini, les tests visent ce serveur ;
//   - sinon, si un serveur répond déjà sur http://127.0.0.1:3000, il est réutilisé ;
//   - sinon, le serveur est lancé automatiquement (node src/index.js) puis arrêté à la fin.
// Les tests créent leurs propres données (identifiants "test-...") et les suppriment à la fin.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import jwt from 'jsonwebtoken';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let BASE = process.env.BASE_URL || '';
let child = null;
let childExited = false;
let token = '';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const JWT_SECRET = process.env.JWT_SECRET || 'api-test-jwt-secret-at-least-32-bytes-long';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function isUp(base) {
  try {
    const r = await fetch(base + '/');
    return r.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  if (BASE) {
    assert.ok(await isUp(BASE), `Aucun serveur ne répond sur ${BASE}`);
    return;
  }
  child = spawn(process.execPath, ['src/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: process.env.TEST_PORT || '3100',
      ADMIN_USERNAME,
      ADMIN_PASSWORD,
      JWT_SECRET,
    },
    stdio: 'ignore',
  });
  child.on('exit', () => { childExited = true; });
  const candidates = [`http://127.0.0.1:${process.env.TEST_PORT || '3100'}`];
  for (let i = 0; i < 50; i++) {
    for (const c of candidates) {
      if (await isUp(c)) { BASE = c; return; }
    }
    if (childExited) break;
    await sleep(200);
  }
  throw new Error('Le serveur ne démarre pas : vérifie que "npm start" fonctionne.');
}

// Appel HTTP : renvoie { status, headers, body (JSON ou null), text }
async function call(method, url, body, rawBody, options = {}) {
  const opts = { method, headers: {} };
  if (options.auth !== false && (options.token || token)) {
    opts.headers.Authorization = `Bearer ${options.token || token}`;
  }
  Object.assign(opts.headers, options.headers || {});
  if (rawBody !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = rawBody;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(BASE + url, opts);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* corps non JSON */ }
  return { status: res.status, headers: res.headers, body: json, text };
}

function assertError(r, status) {
  assert.equal(r.status, status, `statut attendu ${status}, reçu ${r.status} : ${r.text}`);
  assert.ok(r.body, 'le corps d’erreur doit être du JSON');
  assert.equal(r.body.code, status);
  assert.equal(typeof r.body.message, 'string');
}

// Suit tous les liens GET d'une ressource et vérifie qu'ils répondent 200.
async function followLinks(url) {
  const r = await call('GET', url);
  assert.equal(r.status, 200, `GET ${url}`);
  assert.ok(r.body._links, `${url} doit contenir _links`);
  for (const [rel, l] of Object.entries(r.body._links)) {
    if (l.method && l.method !== 'GET') continue;
    const t = await call('GET', l.href);
    assert.equal(t.status, 200, `lien "${rel}" (${l.href}) de ${url}`);
  }
}

before(async () => {
  await startServer();
  const login = await call('POST', '/auth/login', {
    username: ADMIN_USERNAME,
    password: ADMIN_PASSWORD,
  }, undefined, { auth: false });
  assert.equal(login.status, 200, `Connexion de test échouée : ${login.text}`);
  assert.equal(typeof login.body.token, 'string');
  token = login.body.token;
});

after(async () => {
  // Nettoyage des données de test (les erreurs sont ignorées)
  for (const url of [
    '/grands-prix/gp-test-2026',
    '/circuits/test-auth',
    '/pilotes/test-pilote',
    '/pilotes/test-pilote-bis',
    '/voitures/test-voiture',
    '/equipes/test-equipe',
    '/circuits/test-circuit',
  ]) {
    try { await call('DELETE', url); } catch { /* ignoré */ }
  }
  if (child) child.kill();
});

describe('Authentification', () => {
  it('connexion valide renvoie un jeton et des liens HATEOAS', async () => {
    const r = await call('POST', '/auth/login', {
      username: ADMIN_USERNAME,
      password: ADMIN_PASSWORD,
    }, undefined, { auth: false });
    assert.equal(r.status, 200, r.text);
    assert.equal(typeof r.body.token, 'string');
    assert.equal(typeof r.body.expiresIn, 'string');
    assert.equal(r.body._links.self.href, '/auth/login');
  });

  it('connexion invalide renvoie 401 au format d’erreur commun', async () => {
    assertError(await call('POST', '/auth/login', {
      username: ADMIN_USERNAME,
      password: 'mot-de-passe-incorrect',
    }, undefined, { auth: false }), 401);
  });

  it('champs de connexion manquants renvoient 400', async () => {
    assertError(await call('POST', '/auth/login', { username: ADMIN_USERNAME }, undefined, { auth: false }), 400);
  });

  it('POST, PUT, PATCH et DELETE sans jeton ou avec un jeton invalide renvoient 401', async () => {
    const mutations = [
      ['POST', '/circuits', { id: 'test-auth', nom: 'Circuit Auth', pays: 'Test', longueurKm: 4, tours: 40 }],
      ['PUT', '/circuits/test-auth', { nom: 'Circuit Auth', pays: 'Test', longueurKm: 4, tours: 40 }],
      ['PATCH', '/circuits/test-auth', { tours: 41 }],
      ['DELETE', '/circuits/test-auth'],
    ];
    for (const [method, url, body] of mutations) {
      assertError(await call(method, url, body, undefined, { auth: false }), 401);
      assertError(await call(method, url, body, undefined, { token: 'jeton-invalide' }), 401);
      assertError(await call(method, url, body, undefined, {
        headers: { Authorization: 'Basic jeton-invalide' },
      }), 401);
    }
  });

  it('un jeton expiré renvoie 401', async () => {
    const expiredToken = jwt.sign({ sub: ADMIN_USERNAME }, JWT_SECRET, { expiresIn: -1 });
    assertError(await call('PATCH', '/circuits/albert_park', { tours: 58 }, undefined, {
      token: expiredToken,
    }), 401);
  });

  it('les quatre méthodes de mutation réussissent avec un jeton valide', async () => {
    const circuit = { id: 'test-auth', nom: 'Circuit Auth', pays: 'Test', longueurKm: 4, tours: 40 };
    assert.equal((await call('POST', '/circuits', circuit)).status, 201);
    assert.equal((await call('PUT', '/circuits/test-auth', {
      nom: circuit.nom, pays: circuit.pays, longueurKm: circuit.longueurKm, tours: 41,
    })).status, 200);
    assert.equal((await call('PATCH', '/circuits/test-auth', { tours: 42 })).status, 200);
    assert.equal((await call('DELETE', '/circuits/test-auth')).status, 204);
  });

  it('GET reste accessible sans jeton', async () => {
    assert.equal((await call('GET', '/circuits', undefined, undefined, { auth: false })).status, 200);
  });
});

describe('Accueil et HATEOAS', () => {
  it('GET / renvoie la saison et les liens vers les collections', async () => {
    const r = await call('GET', '/');
    assert.equal(r.status, 200);
    assert.equal(r.body.saison, 2026);
    for (const rel of ['circuits', 'equipes', 'voitures', 'pilotes', 'grandsPrix', 'resultats', 'classementPilotes', 'classementConstructeurs']) {
      assert.ok(r.body._links[rel], `lien "${rel}" manquant`);
    }
  });

  it('tous les liens de l’accueil sont suivables', async () => {
    await followLinks('/');
  });

  for (const url of [
    '/pilotes',
    '/pilotes/russell',
    '/equipes/ferrari',
    '/circuits/albert_park',
    '/grands-prix/gp-qatar-2026',
    '/voitures/w17',
    '/resultats/gp-qatar-2026-antonelli',
    '/pilotes/antonelli/classement',
    '/equipes/mercedes/classement',
    '/classements/pilotes',
  ]) {
    it(`les liens de ${url} sont suivables`, async () => {
      await followLinks(url);
    });
  }

  it('les liens de /pilotes/russell pointent vers les bonnes ressources', async () => {
    const r = await call('GET', '/pilotes/russell');
    assert.equal(r.body._links.self.href, '/pilotes/russell');
    assert.equal(r.body._links.equipe.href, '/equipes/mercedes');
    assert.equal(r.body._links.resultats.href, '/pilotes/russell/resultats');
    assert.equal(r.body._links.classement.href, '/pilotes/russell/classement');
    assert.equal(r.body._links.collection.href, '/pilotes');
  });

  it('chaque élément d’une collection a un lien self correct', async () => {
    const r = await call('GET', '/pilotes');
    for (const p of r.body.items) {
      assert.equal(p._links.self.href, `/pilotes/${p.id}`);
    }
  });
});

describe('Consultation (GET)', () => {
  const attendus = [
    ['/circuits', 23],
    ['/equipes', 11],
    ['/voitures', 11],
    ['/pilotes', 25],
    ['/grands-prix', 23],
    ['/classements/pilotes', 25],
    ['/classements/constructeurs', 11],
  ];
  for (const [url, n] of attendus) {
    it(`GET ${url} renvoie ${n} éléments cohérents avec "total"`, async () => {
      const r = await call('GET', url);
      assert.equal(r.status, 200);
      assert.equal(r.body.total, n);
      assert.equal(r.body.items.length, n);
    });
  }

  it('GET /resultats renvoie une collection non vide', async () => {
    const r = await call('GET', '/resultats');
    assert.equal(r.status, 200);
    assert.ok(r.body.total > 0);
    assert.equal(r.body.items.length, r.body.total);
  });

  it('GET /pilotes/russell', async () => {
    const r = await call('GET', '/pilotes/russell');
    assert.equal(r.status, 200);
    assert.equal(r.body.id, 'russell');
    assert.equal(r.body.equipeId, 'mercedes');
    assert.equal(r.body.numero, 63);
  });

  it('GET /equipes/ferrari/pilotes renvoie les 2 pilotes Ferrari', async () => {
    const r = await call('GET', '/equipes/ferrari/pilotes');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 2);
    assert.ok(r.body.items.every((p) => p.equipeId === 'ferrari'));
  });

  it('GET /grands-prix/gp-qatar-2026/resultats : 22 pilotes, triés par position, vainqueur Antonelli', async () => {
    const r = await call('GET', '/grands-prix/gp-qatar-2026/resultats');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 22);
    const classes = r.body.items.filter((x) => x.position !== null);
    const positions = classes.map((x) => x.position);
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
    assert.equal(classes[0].piloteId, 'antonelli');
    assert.equal(classes[0].points, 25);
  });

  it('GET /grands-prix/gp-abu-dhabi-2026/resultats renvoie les 22 résultats', async () => {
    const r = await call('GET', '/grands-prix/gp-abu-dhabi-2026/resultats');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 22);
  });

  it('GET /pilotes/antonelli/resultats ne contient que des résultats d’Antonelli', async () => {
    const r = await call('GET', '/pilotes/antonelli/resultats');
    assert.equal(r.status, 200);
    assert.ok(r.body.total > 0);
    assert.ok(r.body.items.every((x) => x.piloteId === 'antonelli'));
  });

  it('les classements sont triés par position', async () => {
    for (const url of ['/classements/pilotes', '/classements/constructeurs']) {
      const r = await call('GET', url);
      const positions = r.body.items.map((x) => x.position);
      assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
      assert.equal(positions[0], 1);
    }
  });
});

describe('Filtres', () => {
  it('GET /pilotes?equipeId=mercedes', async () => {
    const r = await call('GET', '/pilotes?equipeId=mercedes');
    assert.equal(r.status, 200);
    assert.ok(r.body.total >= 2);
    assert.ok(r.body.items.every((p) => p.equipeId === 'mercedes'));
  });

  it('GET /pilotes?nationalite=Italienne', async () => {
    const r = await call('GET', '/pilotes?nationalite=Italienne');
    assert.equal(r.status, 200);
    assert.ok(r.body.total >= 1);
    assert.ok(r.body.items.every((p) => p.nationalite === 'Italienne'));
  });

  it('GET /circuits?pays=Australie', async () => {
    const r = await call('GET', '/circuits?pays=Australie');
    assert.equal(r.status, 200);
    assert.ok(r.body.total >= 1);
    assert.ok(r.body.items.every((c) => c.pays === 'Australie'));
  });

  it('GET /resultats?grandPrixId=gp-qatar-2026', async () => {
    const r = await call('GET', '/resultats?grandPrixId=gp-qatar-2026');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 22);
    assert.ok(r.body.items.every((x) => x.grandPrixId === 'gp-qatar-2026'));
  });

  it('GET /resultats?piloteId=russell', async () => {
    const r = await call('GET', '/resultats?piloteId=russell');
    assert.equal(r.status, 200);
    assert.ok(r.body.total > 0);
    assert.ok(r.body.items.every((x) => x.piloteId === 'russell'));
  });
});

describe('Erreurs 404', () => {
  for (const url of [
    '/circuits/inconnu',
    '/equipes/inconnu',
    '/voitures/inconnu',
    '/pilotes/inconnu',
    '/grands-prix/inconnu',
    '/resultats/inconnu',
    '/pilotes/inconnu/resultats',
    '/equipes/inconnu/pilotes',
    '/grands-prix/inconnu/resultats',
  ]) {
    it(`GET ${url} renvoie 404`, async () => {
      assertError(await call('GET', url), 404);
    });
  }

  it('DELETE d’une ressource inconnue renvoie 404', async () => {
    assertError(await call('DELETE', '/pilotes/inconnu'), 404);
  });
});

describe('Cycle de vie complet d’un circuit (POST, GET, PUT, PATCH, DELETE)', () => {
  const circuit = { id: 'test-circuit', nom: 'Circuit de Test', pays: 'Testland', longueurKm: 4.2, tours: 50 };

  it('POST crée le circuit (201 + Location + _links)', async () => {
    const r = await call('POST', '/circuits', circuit);
    assert.equal(r.status, 201, r.text);
    assert.ok(r.headers.get('location').endsWith('/circuits/test-circuit'));
    assert.equal(r.body.id, 'test-circuit');
    assert.equal(r.body._links.self.href, '/circuits/test-circuit');
  });

  it('GET retrouve le circuit créé', async () => {
    const r = await call('GET', '/circuits/test-circuit');
    assert.equal(r.status, 200);
    assert.equal(r.body.nom, 'Circuit de Test');
  });

  it('POST avec un id déjà utilisé renvoie 409', async () => {
    assertError(await call('POST', '/circuits', circuit), 409);
  });

  it('POST avec un corps invalide renvoie 400', async () => {
    assertError(await call('POST', '/circuits', { id: 'test-circuit-2', pays: 'X', longueurKm: 1, tours: 10 }), 400); // nom manquant
    assertError(await call('POST', '/circuits', { ...circuit, id: 'test-circuit-2', tours: 0 }), 400); // tours < 1
    assertError(await call('POST', '/circuits', { ...circuit, id: 'test-circuit-2', longueurKm: -3 }), 400); // longueur <= 0
    assertError(await call('POST', '/circuits', { ...circuit, id: 'Id Invalide!' }), 400); // id hors pattern
  });

  it('POST avec du JSON mal formé renvoie 400', async () => {
    assertError(await call('POST', '/circuits', undefined, '{ pas du json'), 400);
  });

  it('PUT remplace tous les champs', async () => {
    const r = await call('PUT', '/circuits/test-circuit', { nom: 'Nouveau nom', pays: 'Autreland', longueurKm: 5.5, tours: 40 });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.body.id, 'test-circuit');
    assert.equal(r.body.nom, 'Nouveau nom');
    assert.equal(r.body.pays, 'Autreland');
    assert.equal(r.body.tours, 40);
  });

  it('PUT incomplet renvoie 400', async () => {
    assertError(await call('PUT', '/circuits/test-circuit', { nom: 'Seulement le nom' }), 400);
  });

  it('PATCH ne modifie que les champs fournis', async () => {
    const r = await call('PATCH', '/circuits/test-circuit', { tours: 60 });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.body.tours, 60);
    assert.equal(r.body.nom, 'Nouveau nom');
    assert.equal(r.body.pays, 'Autreland');
  });

  it('PATCH avec un corps vide renvoie 400', async () => {
    assertError(await call('PATCH', '/circuits/test-circuit', {}), 400);
  });

  it('PATCH / PUT d’un circuit inconnu renvoie 404', async () => {
    assertError(await call('PATCH', '/circuits/inconnu', { tours: 5 }), 404);
    assertError(await call('PUT', '/circuits/inconnu', { nom: 'a', pays: 'b', longueurKm: 1, tours: 1 }), 404);
  });

  it('DELETE supprime le circuit (204) puis GET renvoie 404', async () => {
    const d = await call('DELETE', '/circuits/test-circuit');
    assert.equal(d.status, 204);
    assertError(await call('GET', '/circuits/test-circuit'), 404);
  });
});

describe('Équipes et voitures', () => {
  it('cycle de vie d’une équipe', async () => {
    const equipe = { id: 'test-equipe', nom: 'Écurie de Test', pays: 'Testland', directeur: 'Jean Test', annee: 2026 };
    const c = await call('POST', '/equipes', equipe);
    assert.equal(c.status, 201, c.text);
    assert.equal(c.body._links.self.href, '/equipes/test-equipe');
    const p = await call('PATCH', '/equipes/test-equipe', { directeur: 'Marie Test' });
    assert.equal(p.status, 200);
    assert.equal(p.body.directeur, 'Marie Test');
    assert.equal(p.body.nom, 'Écurie de Test');
    assertError(await call('POST', '/equipes', equipe), 409);
    assert.equal((await call('DELETE', '/equipes/test-equipe')).status, 204);
    assertError(await call('GET', '/equipes/test-equipe'), 404);
  });

  it('une voiture ne peut pas référencer une équipe inexistante (422)', async () => {
    const r = await call('POST', '/voitures', { id: 'test-voiture', modele: 'Test 1', moteur: 'V6', equipeId: 'inexistante' });
    assertError(r, 422);
  });

  it('cycle de vie d’une voiture', async () => {
    const c = await call('POST', '/voitures', { id: 'test-voiture', modele: 'Test 1', moteur: 'V6', equipeId: 'mercedes' });
    assert.equal(c.status, 201, c.text);
    assert.equal(c.body._links.equipe.href, '/equipes/mercedes');
    assertError(await call('PATCH', '/voitures/test-voiture', { equipeId: 'inexistante' }), 422);
    const p = await call('PATCH', '/voitures/test-voiture', { modele: 'Test 2' });
    assert.equal(p.status, 200);
    assert.equal(p.body.modele, 'Test 2');
    assert.equal((await call('DELETE', '/voitures/test-voiture')).status, 204);
  });
});

describe('Pilotes : cohérence des données', () => {
  const pilote = { id: 'test-pilote', nom: 'Test', prenom: 'Pilote', numero: 98, nationalite: 'Française', equipeId: 'mercedes' };

  it('un pilote ne peut pas référencer une équipe inexistante (422)', async () => {
    assertError(await call('POST', '/pilotes', { ...pilote, equipeId: 'inexistante' }), 422);
  });

  it('POST crée un pilote, visible dans la liste de son équipe', async () => {
    const c = await call('POST', '/pilotes', pilote);
    assert.equal(c.status, 201, c.text);
    const liste = await call('GET', '/equipes/mercedes/pilotes');
    assert.ok(liste.body.items.some((p) => p.id === 'test-pilote'));
  });

  it('le numéro de course doit être unique (409) à la création et à la modification', async () => {
    assertError(await call('POST', '/pilotes', { ...pilote, id: 'test-pilote-bis', numero: 63 }), 409);
    assertError(await call('PATCH', '/pilotes/test-pilote', { numero: 63 }), 409);
    assertError(await call('PUT', '/pilotes/test-pilote', { nom: 'Test', prenom: 'Pilote', numero: 63, nationalite: 'Française', equipeId: 'mercedes' }), 409);
  });

  it('on ne peut pas déplacer un pilote vers une équipe inexistante (422)', async () => {
    assertError(await call('PATCH', '/pilotes/test-pilote', { equipeId: 'inexistante' }), 422);
  });

  it('DELETE du pilote de test (204)', async () => {
    assert.equal((await call('DELETE', '/pilotes/test-pilote')).status, 204);
  });

  it('on ne peut pas supprimer une ressource encore référencée (409)', async () => {
    assertError(await call('DELETE', '/equipes/mercedes'), 409); // a des pilotes et des voitures
    assertError(await call('DELETE', '/circuits/albert_park'), 409); // utilisé par un grand prix
    assertError(await call('DELETE', '/pilotes/russell'), 409); // a des résultats
  });
});

describe('Grands prix et résultats : règles de cohérence', () => {
  it('un grand prix ne peut pas référencer un circuit inexistant (422)', async () => {
    assertError(await call('POST', '/grands-prix', { id: 'gp-test-2026', nom: 'GP de Test', date: '2026-12-31', circuitId: 'inexistant' }), 422);
  });

  it('POST crée le grand prix de test', async () => {
    const r = await call('POST', '/grands-prix', { id: 'gp-test-2026', nom: 'GP de Test', date: '2026-12-31', circuitId: 'albert_park' });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.body._links.circuit.href, '/circuits/albert_park');
  });

  it('POST d’un résultat : les points sont calculés par le serveur', async () => {
    const r = await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'russell', position: 1, statut: 'classe', meilleurTour: true });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.body.id, 'gp-test-2026-russell');
    assert.equal(r.body.points, 25);
    assert.ok(r.headers.get('location').endsWith('/resultats/gp-test-2026-russell'));
  });

  it('un pilote n’a qu’un résultat par grand prix (409)', async () => {
    assertError(await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'russell', position: 5, statut: 'classe', meilleurTour: false }), 409);
  });

  it('une position n’est attribuée qu’à un seul pilote (409)', async () => {
    assertError(await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'norris', position: 1, statut: 'classe', meilleurTour: false }), 409);
  });

  it('un seul pilote par grand prix a le meilleur tour (409)', async () => {
    assertError(await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'norris', position: 2, statut: 'classe', meilleurTour: true }), 409);
  });

  it('un résultat doit référencer un pilote existant (422)', async () => {
    assertError(await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'inconnu', position: 4, statut: 'classe', meilleurTour: false }), 422);
  });

  it('un statut invalide est refusé (400)', async () => {
    assertError(await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'norris', position: 2, statut: 'bidon', meilleurTour: false }), 400);
  });

  it('un grand prix inconnu renvoie 404 pour POST /resultats', async () => {
    assertError(await call('POST', '/grands-prix/inconnu/resultats', { piloteId: 'norris', position: 2, statut: 'classe', meilleurTour: false }), 404);
  });

  it('deuxième résultat valide : 18 points pour la 2e place', async () => {
    const r = await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'norris', position: 2, statut: 'classe', meilleurTour: false });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.body.points, 18);
  });

  it('PATCH de la position recalcule les points', async () => {
    const r = await call('PATCH', '/resultats/gp-test-2026-norris', { position: 3 });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.body.position, 3);
    assert.equal(r.body.points, 15);
  });

  it('PATCH vers une position déjà prise renvoie 409', async () => {
    assertError(await call('PATCH', '/resultats/gp-test-2026-norris', { position: 1 }), 409);
  });

  it('un abandon (DNF, position null) vaut 0 point', async () => {
    const r = await call('POST', '/grands-prix/gp-test-2026/resultats', { piloteId: 'hamilton', position: null, statut: 'DNF', meilleurTour: false });
    assert.equal(r.status, 201, r.text);
    assert.equal(r.body.position, null);
    assert.equal(r.body.points, 0);
  });

  it('GET /grands-prix/gp-test-2026/resultats liste les 3 résultats', async () => {
    const r = await call('GET', '/grands-prix/gp-test-2026/resultats');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 3);
  });

  it('supprimer le grand prix supprime ses résultats en cascade', async () => {
    assert.equal((await call('DELETE', '/grands-prix/gp-test-2026')).status, 204);
    assertError(await call('GET', '/grands-prix/gp-test-2026'), 404);
    assertError(await call('GET', '/resultats/gp-test-2026-russell'), 404);
    const r = await call('GET', '/resultats?grandPrixId=gp-test-2026');
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 0);
  });
});

describe('Interface web', () => {
  it('GET /ui affiche la page HTML', async () => {
    const r = await call('GET', '/ui');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/html/);
    assert.match(r.text, /API Formule 1/);
  });

  it('GET /docs affiche Swagger UI', async () => {
    const r = await call('GET', '/docs');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') || '', /text\/html/);
    assert.match(r.text, /swagger/i);
  });

  it('GET /openapi.yaml renvoie la spécification brute', async () => {
    const r = await call('GET', '/openapi.yaml');
    assert.equal(r.status, 200);
    assert.match(r.text, /openapi: 3\.0\.3/);
  });

  it('GET / reste le point d’entrée JSON de l’API', async () => {
    const r = await call('GET', '/');
    assert.match(r.headers.get('content-type') || '', /application\/json/);
  });
});
