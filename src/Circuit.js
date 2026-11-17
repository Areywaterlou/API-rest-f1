export default class Circuit {
  constructor({ id, nom, pays, longueurKm, tours }) {
    this.id = id;
    this.nom = nom;
    this.pays = pays;
    this.longueurKm = longueurKm;
    this.tours = tours;
  }

  toJSON() {
    return { id: this.id, nom: this.nom, pays: this.pays, longueurKm: this.longueurKm, tours: this.tours };
  }
}
