// Petites fonctions partagées par les contrôleurs.

export const findById = (liste, id) => (liste || []).find(x => x.id === id);

export const existe = (liste, id) => (liste || []).some(x => x.id === id);

// Supprime EN PLACE les éléments qui vérifient le prédicat (la liste reste la même référence)
export function removeWhere(liste, predicat) {
  for (let i = liste.length - 1; i >= 0; i--) {
    if (predicat(liste[i])) liste.splice(i, 1);
  }
}

// Retire _links (lecture seule) d'un corps de requête déjà validé
export function withoutLinks(body) {
  const { _links, ...reste } = body;
  return reste;
}

// Remplace le contenu d'un objet en mémoire sans changer sa référence
export function replaceInPlace(cible, nouveau) {
  for (const cle of Object.keys(cible)) delete cible[cle];
  Object.assign(cible, nouveau);
}

// Remet les positions d'un classement à 1..n après une suppression
export function renumeroter(classement) {
  classement.sort((a, b) => a.position - b.position);
  classement.forEach((entree, i) => { entree.position = i + 1; });
}

// Réponse 201 avec l'en-tête Location
export function created(res, location, corps) {
  return res.status(201).location(location).json(corps);
}

// Comparaison de texte insensible à la casse (filtres ?pays=, ?nationalite=)
export const memeTexte = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
