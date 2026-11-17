export default class Pilote {
  constructor({ id, nom, prenom, numero, nationalite, equipeId }) {
    this.id = id;
    this.nom = nom;
    this.prenom = prenom;
    this.numero = numero;
    this.nationalite = nationalite;
    this.equipeId = equipeId;
  }

  get nomComplet() {
    return `${this.prenom} ${this.nom}`;
  }

  toJSON() {
    return {
      id: this.id, nom: this.nom, prenom: this.prenom,
      numero: this.numero, nationalite: this.nationalite, equipeId: this.equipeId,
    };
  }
}
