export default class Equipe {
  constructor({ id, nom, pays, directeur, annee }) {
    this.id = id;
    this.nom = nom;
    this.pays = pays;
    this.directeur = directeur;
    this.annee = annee;
  }

  toJSON() {
    return { id: this.id, nom: this.nom, pays: this.pays, directeur: this.directeur, annee: this.annee };
  }
}
