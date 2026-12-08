# API REST Formule 1 – Saison 2026

Projet R5.08 – Serveur REST en Node.js (Express) documenté avec OpenAPI 3.0.
Auteur : Arthur Reymond (monôme).

L'API décrit la saison 2026 de Formule 1 : circuits, grands prix, équipes, voitures, pilotes, résultats et classements.
Les réponses suivent le principe **HATEOAS** : chaque ressource et chaque collection contient un objet `_links` avec les liens de navigation.

Une **interface web minimale** est aussi disponible sur `/ui` pour parcourir l'API en cliquant (voir la section 2).

## 1. Spécification du système

### Entités

| Entité | Champs | Relations |
|---|---|---|
| **Circuit** | id, nom, pays, longueurKm, tours | 1 circuit → * grands prix |
| **GrandPrix** | id, nom, date, circuitId | 1 grand prix → * résultats |
| **Equipe** | id, nom, pays, directeur, annee | 1 équipe → * pilotes, * voitures, 1 classement constructeurs |
| **Voiture** | id, modele, moteur, equipeId | * voitures → 1 équipe |
| **Pilote** | id, nom, prenom, numero, nationalite, equipeId | * pilotes → 1 équipe, 1 pilote → * résultats, 1 classement pilotes |
| **Resultat** | id, grandPrixId, piloteId, position, statut, points, meilleurTour | * résultats → 1 grand prix, * résultats → 1 pilote |
| **ClassementPilote** | position, piloteId, points, victoires, pole | 1 → 1 pilote |
| **ClassementConstructeur** | position, equipeId, points, victoires | 1 → 1 équipe |

### Diagramme UML

```mermaid
classDiagram
  Circuit "1" --> "*" GrandPrix : accueille
  GrandPrix "1" --> "*" Resultat : contient
  Equipe "1" --> "*" Pilote : engage
  Equipe "1" --> "*" Voiture : utilise
  Pilote "1" --> "*" Resultat : obtient
  Pilote "1" --> "0..1" ClassementPilote : classement
  Equipe "1" --> "0..1" ClassementConstructeur : classement
```

### Règles de cohérence

Les règles ci-dessous sont définies dans la spécification OpenAPI et appliquées par le serveur :

- Les identifiants (slugs) sont choisis par le client ; un doublon renvoie **409**.
- Une clé étrangère inexistante dans le corps d'une requête (`equipeId`, `circuitId`, `piloteId`) renvoie **422**.
- Le numéro de course d'un pilote est unique (**409** sinon).
- Un circuit ne peut pas être supprimé tant qu'un grand prix l'utilise (**409**).
- Une équipe ne peut pas être supprimée tant qu'elle a des pilotes ou des voitures (**409**) ; son entrée au classement constructeurs est supprimée avec elle.
- Un pilote ne peut pas être supprimé tant qu'il a des résultats (**409**) ; son entrée au classement pilotes est supprimée avec lui.
- Supprimer un grand prix supprime en cascade tous ses résultats.
- Résultats : un pilote n'a qu'un résultat par grand prix, une position n'est attribuée qu'à un seul pilote par grand prix, et un seul pilote par grand prix a le meilleur tour.
- Les **points d'un résultat sont calculés par le serveur** à partir de la position et du barème de la saison ; l'identifiant d'un résultat est `<grandPrixId>-<piloteId>`.
- Les classements sont **en lecture seule** : c'est un instantané fourni avec le jeu de données, il n'est pas recalculé.

### Routes principales

| Ressource | Routes |
|---|---|
| Accueil | `GET /` |
| Authentification | `POST /auth/login` |
| Circuits | `GET/POST /circuits`, `GET/PUT/PATCH/DELETE /circuits/{id}`, `GET /circuits/{id}/grands-prix` |
| Équipes | `GET/POST /equipes`, `GET/PUT/PATCH/DELETE /equipes/{id}`, `GET /equipes/{id}/pilotes`, `/voitures`, `/classement` |
| Voitures | `GET/POST /voitures`, `GET/PUT/PATCH/DELETE /voitures/{id}` |
| Pilotes | `GET/POST /pilotes`, `GET/PUT/PATCH/DELETE /pilotes/{id}`, `GET /pilotes/{id}/resultats`, `/classement` |
| Grands prix | `GET/POST /grands-prix`, `GET/PUT/PATCH/DELETE /grands-prix/{id}`, `GET /grands-prix/{id}/resultats`, `POST /grands-prix/{id}/resultats` |
| Résultats | `GET /resultats`, `GET/PUT/PATCH/DELETE /resultats/{id}` |
| Classements | `GET /classements/pilotes`, `GET /classements/constructeurs` |
| Interface web | `GET /ui` (page HTML, hors spécification OpenAPI) |
| Documentation | `GET /docs`, `GET /openapi.yaml` (hors spécification OpenAPI) |

Des filtres sont disponibles en paramètres de requête : `pays` (circuits, équipes), `equipeId` (voitures, pilotes), `nationalite` (pilotes), `circuitId` (grands prix), `grandPrixId` et `piloteId` (résultats).

La spécification complète est dans [`openapi.yaml`](openapi.yaml).

### Codes d'erreur

`400` requête invalide · `404` ressource inconnue · `409` conflit ou règle de cohérence · `422` référence inexistante dans le corps.
Les erreurs ont la forme `{ "code": 404, "message": "...", "details": [...] }`.

## 2. Exécuter le serveur

**Prérequis** : Node.js 20 ou plus récent.

```bash
npm install
npm start
```

Le serveur écoute sur **http://localhost:3000**.

- Point d'entrée de l'API : http://localhost:3000/
- Interface web pour naviguer en cliquant : http://localhost:3000/ui
- Documentation Swagger interactive : http://localhost:3000/docs (spécification brute : http://localhost:3000/openapi.yaml)
- Alternative : ouvrir `openapi.yaml` dans https://editor.swagger.io

Exemples :

```bash
curl http://localhost:3000/pilotes/russell
curl "http://localhost:3000/pilotes?equipeId=mercedes"
curl http://localhost:3000/grands-prix/gp-qatar-2026/resultats
curl -X POST http://localhost:3000/auth/login \
     -H "Content-Type: application/json" \
     -d '{"username":"admin","password":"admin123"}'
curl -X PATCH http://localhost:3000/circuits/albert_park \
     -H "Authorization: Bearer <token>" \
     -H "Content-Type: application/json" -d '{"tours": 57}'
```

Les données sont chargées en mémoire au démarrage depuis `data.json` : les modifications faites via l'API ne sont pas sauvegardées et un redémarrage restaure le jeu de données d'origine (tests déterministes).

### Authentification

Toutes les routes `GET` restent publiques. Les opérations de modification (`POST`, `PUT`, `PATCH`, `DELETE`), y compris sur les résultats, nécessitent un jeton Bearer. La connexion est disponible sur `POST /auth/login` avec `{ "username": "...", "password": "..." }`. Par défaut, les identifiants de démonstration sont `admin` / `admin123` ; ils ne doivent pas être conservés pour une API exposée.

Pour personnaliser les identifiants et le secret JWT, copier `.env.example` vers `.env`, puis modifier ses valeurs. `JWT_EXPIRES_IN` configure la durée de validité (par défaut `1h`) ; choisir un secret aléatoire long pour `JWT_SECRET`. Le fichier `.env` est ignoré par Git.

Exemple PowerShell pour obtenir un jeton et appeler une route protégée :

```powershell
$login = Invoke-RestMethod -Method Post http://localhost:3000/auth/login `
  -ContentType 'application/json' -Body '{"username":"admin","password":"admin123"}'
Invoke-RestMethod -Method Patch http://localhost:3000/circuits/albert_park `
  -Headers @{ Authorization = "Bearer $($login.token)" } `
  -ContentType 'application/json' -Body '{"tours":57}'
```

L'interface `/ui` permet également de se connecter ; elle joint le jeton aux requêtes de suppression.

### Interface web (`/ui`)

Une fois le serveur lancé, ouvrir **http://localhost:3000/ui** permet de se promener dans l'API sans écrire d'URL ni de requête :

- un menu et des tuiles donnent accès à chaque collection (circuits, équipes, pilotes, grands prix, résultats, classements…) ;
- chaque collection s'affiche en tableau, avec un champ de filtre ; un clic sur une ligne ouvre la ressource ;
- sur une ressource, les clés étrangères (`equipeId`, `piloteId`, `circuitId`, `grandPrixId`) et les liens liés (résultats, classement, circuit…) sont cliquables ;
- un bouton « Supprimer » appelle `DELETE` et affiche l'erreur de l'API en cas de conflit (par exemple 409 si une équipe a encore des pilotes).

L'interface est une simple page HTML (`public/index.html`) sans dépendance : elle ne connaît aucune URL de l'API en dehors de `/` et navigue uniquement grâce aux liens HATEOAS (`_links`) renvoyés par le serveur. Elle ne fait pas partie de la spécification OpenAPI : l'API reste utilisable seule, avec `curl` ou Swagger.

### Tests

```bash
npm test
```

Les tests d'intégration (`test/api.test.js`) utilisent le lanceur de tests intégré à Node (`node:test`) et `fetch`. Sans `BASE_URL`, `npm test` démarre un serveur isolé sur le port 3100 puis l'arrête à la fin (personnalisable avec `TEST_PORT`). Pour viser un serveur déjà lancé : `BASE_URL=http://127.0.0.1:4000 npm test` (et définir `ADMIN_USERNAME` / `ADMIN_PASSWORD` si ses identifiants diffèrent des valeurs de démonstration).

Les tests créent leurs propres données (identifiants `test-...`) et les suppriment à la fin. Ils vérifient :

- **HATEOAS** : chaque collection et chaque ressource contient des `_links`, et tous les liens GET renvoyés répondent 200 ;
- **consultation** : effectifs des collections, ressources imbriquées (`/equipes/{id}/pilotes`, `/grands-prix/{id}/resultats`…), tri des résultats et des classements, filtres ;
- **cycle de vie complet** d'un circuit avec les cinq verbes (POST avec en-tête `Location`, GET, PUT, PATCH, DELETE) ;
- **codes d'erreur** : 400 (corps invalide, JSON mal formé, statut inconnu), 404, 409 (doublons, numéro de course, suppression d'une ressource encore référencée, position ou meilleur tour déjà attribués) et 422 (clé étrangère inexistante) ;
- **authentification** : connexion valide et invalide, erreurs 401 sur les mutations sans jeton ou avec un jeton invalide/expiré, mutation autorisée avec un jeton valide et GET public ;
- **cohérence des données** : calcul des points par le serveur, recalcul après modification de la position, suppression en cascade des résultats d'un grand prix ;
- **interface** : `/ui` renvoie du HTML et `/` reste le point d'entrée JSON.

## 3. Jeu de données

Fichier [`data.json`](data.json), construit à la main d'après les résultats officiels de la saison 2026 (formula1.com et sites spécialisés) :

| Collection | Nombre d'éléments |
|---|---|
| circuits | 23 |
| equipes | 11 |
| voitures | 11 |
| pilotes | 25 |
| grandsPrix | 23 |
| resultats | 506 (23 grands prix) |
| classementPilotes | 25 |
| classementConstructeurs | 11 | |

- Le fichier contient aussi le barème de points (`reglementationPoints`).
- Les résultats couvrent les 23 grands prix, de l'Australie à Abu Dhabi (6 décembre 2026).
- Les statuts possibles d'un résultat sont `classe`, `DNF`, `DNS` et `NC`. Un pilote non classé a `position: null`.
- Les classements sont un instantané lié au jeu de données.

## 4. Méthodologie

J'ai d'abord écrit la spécification OpenAPI avant de faire le serveur,elle m'a servi de plan pour le code des contrôleurs. et j'ai pu garder une ligne directrice claire.