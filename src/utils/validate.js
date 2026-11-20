// Validation des corps de requête (code 400). Les règles reprennent les schémas de l'OpenAPI.
// Usage dans un contrôleur :
//   const erreurs = validators.pilote.create(req.body);
//   if (erreurs.length) return badRequest(res, erreurs);
// Modes : create (POST), replace (PUT), patch (PATCH).

const ID = { type: 'string', pattern: /^[a-z0-9_-]+$/ };

// --- Vérification d'une valeur selon sa règle ---
function checkValue(name, value, rule) {
  if (value === null) {
    return rule.nullable ? null : `${name} : ne peut pas être null`;
  }
  switch (rule.type) {
    case 'string':
      if (typeof value !== 'string' || value.trim() === '') return `${name} : chaîne non vide attendue`;
      if (rule.pattern && !rule.pattern.test(value)) return `${name} : format invalide (lettres minuscules, chiffres, - et _)`;
      break;
    case 'integer':
      if (!Number.isInteger(value)) return `${name} : entier attendu`;
      break;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${name} : nombre attendu`;
      break;
    case 'boolean':
      if (typeof value !== 'boolean') return `${name} : booléen attendu`;
      break;
    case 'date':
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
        return `${name} : date au format AAAA-MM-JJ attendue`;
      }
      break;
    default:
      return `${name} : type de règle inconnu`;
  }
  if (rule.enum && !rule.enum.includes(value)) return `${name} : valeur parmi ${rule.enum.join(', ')}`;
  if (rule.min !== undefined && (rule.exclusiveMin ? value <= rule.min : value < rule.min)) {
    return `${name} : doit être ${rule.exclusiveMin ? 'strictement supérieur' : 'supérieur ou égal'} à ${rule.min}`;
  }
  if (rule.max !== undefined && value > rule.max) return `${name} : doit être inférieur ou égal à ${rule.max}`;
  return null;
}

// --- Validation d'un corps complet ---
function validateBody(body, { fields, required, minProps = 0 }) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return ['Le corps de la requête doit être un objet JSON'];
  }
  const erreurs = [];
  // _links est en lecture seule : on l'ignore s'il est renvoyé tel quel par le client
  const keys = Object.keys(body).filter(k => k !== '_links');

  for (const key of keys) {
    if (!(key in fields)) erreurs.push(`${key} : champ inconnu ou non modifiable`);
  }
  for (const key of required) {
    if (!(key in body)) erreurs.push(`${key} : champ obligatoire`);
  }
  for (const key of keys) {
    if (key in fields) {
      const e = checkValue(key, body[key], fields[key]);
      if (e) erreurs.push(e);
    }
  }
  if (minProps > 0 && keys.length < minProps) erreurs.push('Au moins un champ à modifier est requis');
  return erreurs;
}

// --- Fabrique : un validateur create / replace / patch à partir de {create, replace, patch} ---
function makeValidator({ create, replace, patch }) {
  return {
    create: body => validateBody(body, create),
    replace: body => validateBody(body, replace),
    patch: body => validateBody(body, { ...patch, minProps: 1 }),
  };
}

// Cas standard : id fourni à la création seulement, PUT remplace tout, PATCH est partiel
function crud(fields, required) {
  return makeValidator({
    create: { fields: { id: ID, ...fields }, required: ['id', ...required] },
    replace: { fields, required },
    patch: { fields, required: [] },
  });
}

const STATUTS = ['classe', 'DNF', 'DNS', 'NC'];

export const validators = {
  circuit: crud(
    {
      nom: { type: 'string' },
      pays: { type: 'string' },
      longueurKm: { type: 'number', min: 0, exclusiveMin: true },
      tours: { type: 'integer', min: 1 },
    },
    ['nom', 'pays', 'longueurKm', 'tours'],
  ),

  equipe: crud(
    {
      nom: { type: 'string' },
      pays: { type: 'string' },
      directeur: { type: 'string' },
      annee: { type: 'integer' },
    },
    ['nom', 'pays', 'directeur', 'annee'],
  ),

  voiture: crud(
    {
      modele: { type: 'string' },
      moteur: { type: 'string' },
      equipeId: { type: 'string' },
    },
    ['modele', 'moteur', 'equipeId'],
  ),

  pilote: crud(
    {
      nom: { type: 'string' },
      prenom: { type: 'string' },
      numero: { type: 'integer', min: 1, max: 99 },
      nationalite: { type: 'string' },
      equipeId: { type: 'string' },
    },
    ['nom', 'prenom', 'numero', 'nationalite', 'equipeId'],
  ),

  grandPrix: crud(
    {
      nom: { type: 'string' },
      date: { type: 'date' },
      circuitId: { type: 'string' },
    },
    ['nom', 'date', 'circuitId'],
  ),

  // Résultat : piloteId seulement à la création (le grand prix vient du chemin),
  // id et points sont calculés par le serveur, grandPrixId/piloteId ne changent plus ensuite.
  resultat: makeValidator({
    create: {
      fields: {
        piloteId: { type: 'string' },
        position: { type: 'integer', min: 1, nullable: true },
        statut: { type: 'string', enum: STATUTS },
        meilleurTour: { type: 'boolean' },
      },
      required: ['piloteId', 'statut', 'meilleurTour'],
    },
    replace: {
      fields: {
        position: { type: 'integer', min: 1, nullable: true },
        statut: { type: 'string', enum: STATUTS },
        meilleurTour: { type: 'boolean' },
      },
      required: ['statut', 'meilleurTour'],
    },
    patch: {
      fields: {
        position: { type: 'integer', min: 1, nullable: true },
        statut: { type: 'string', enum: STATUTS },
        meilleurTour: { type: 'boolean' },
      },
      required: [],
    },
  }),
};
