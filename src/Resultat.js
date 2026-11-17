export default class Resultat {
  constructor({ id, grandPrixId, piloteId, position, statut = 'classe', points, meilleurTour }) {
    this.id = id;
    this.grandPrixId = grandPrixId;
    this.piloteId = piloteId;
    this.position = position; // null si non classé
    this.statut = statut;     // "classe" | "DNF" | "DNS" | "NC"
    this.points = points;
    this.meilleurTour = meilleurTour;
  }

  toJSON() {
    return {
      id: this.id, grandPrixId: this.grandPrixId, piloteId: this.piloteId,
      position: this.position, statut: this.statut, points: this.points, meilleurTour: this.meilleurTour,
    };
  }
}
