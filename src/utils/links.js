// Liens HATEOAS. Les relations sont celles décrites dans l'OpenAPI (objet "_links").
// Les href sont relatifs à la racine du serveur.

const link = (href, method) => (method ? { href, method } : { href });

// --- Liens par ressource ---
export const links = {
  circuit: c => ({
    self: link(`/circuits/${c.id}`),
    grandsPrix: link(`/circuits/${c.id}/grands-prix`),
    collection: link('/circuits'),
  }),
  equipe: e => ({
    self: link(`/equipes/${e.id}`),
    pilotes: link(`/equipes/${e.id}/pilotes`),
    voitures: link(`/equipes/${e.id}/voitures`),
    classement: link(`/equipes/${e.id}/classement`),
    collection: link('/equipes'),
  }),
  voiture: v => ({
    self: link(`/voitures/${v.id}`),
    equipe: link(`/equipes/${v.equipeId}`),
    collection: link('/voitures'),
  }),
  pilote: p => ({
    self: link(`/pilotes/${p.id}`),
    equipe: link(`/equipes/${p.equipeId}`),
    resultats: link(`/pilotes/${p.id}/resultats`),
    classement: link(`/pilotes/${p.id}/classement`),
    collection: link('/pilotes'),
  }),
  grandPrix: g => ({
    self: link(`/grands-prix/${g.id}`),
    circuit: link(`/circuits/${g.circuitId}`),
    resultats: link(`/grands-prix/${g.id}/resultats`),
    collection: link('/grands-prix'),
  }),
  resultat: r => ({
    self: link(`/resultats/${r.id}`),
    grandPrix: link(`/grands-prix/${r.grandPrixId}`),
    pilote: link(`/pilotes/${r.piloteId}`),
    collection: link('/resultats'),
  }),
  classementPilote: c => ({
    self: link(`/pilotes/${c.piloteId}/classement`),
    pilote: link(`/pilotes/${c.piloteId}`),
    collection: link('/classements/pilotes'),
  }),
  classementConstructeur: c => ({
    self: link(`/equipes/${c.equipeId}/classement`),
    equipe: link(`/equipes/${c.equipeId}`),
    collection: link('/classements/constructeurs'),
  }),
};

// --- Représentation d'une ressource : ses champs + _links ---
function plain(obj) {
  return typeof obj.toJSON === 'function' ? obj.toJSON() : { ...obj };
}

export const represent = Object.fromEntries(
  Object.entries(links).map(([nom, fn]) => [nom, obj => ({ ...plain(obj), _links: fn(obj) })]),
);

// --- Représentation d'une collection : { total, items, _links } ---
// nom : clé de `represent` (ex. 'pilote') ; selfHref : URL de la collection demandée (avec ses filtres)
export function collection(items, nom, selfHref, extraLinks = {}) {
  const liste = [...items];
  return {
    total: liste.length,
    items: liste.map(represent[nom]),
    _links: { self: link(selfHref), accueil: link('/'), ...extraLinks },
  };
}

// --- Point d'entrée GET / ---
export function accueil(saison) {
  return {
    saison,
    _links: {
      self: link('/'),
      circuits: link('/circuits'),
      equipes: link('/equipes'),
      voitures: link('/voitures'),
      pilotes: link('/pilotes'),
      grandsPrix: link('/grands-prix'),
      resultats: link('/resultats'),
      classementPilotes: link('/classements/pilotes'),
      classementConstructeurs: link('/classements/constructeurs'),
    },
  };
}
