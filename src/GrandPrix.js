export default class GrandPrix {
  constructor({ id, nom, date, circuitId }) {
    this.id = id;
    this.nom = nom;
    this.date = date; // "YYYY-MM-DD"
    this.circuitId = circuitId;
  }

  toJSON() {
    return { id: this.id, nom: this.nom, date: this.date, circuitId: this.circuitId };
  }
}
