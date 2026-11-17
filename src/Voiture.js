export default class Voiture {
  constructor({ id, modele, moteur, equipeId }) {
    this.id = id;
    this.modele = modele;
    this.moteur = moteur;
    this.equipeId = equipeId;
  }

  toJSON() {
    return { id: this.id, modele: this.modele, moteur: this.moteur, equipeId: this.equipeId };
  }
}
