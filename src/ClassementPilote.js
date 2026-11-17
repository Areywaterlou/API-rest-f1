export default class ClassementPilote {
  constructor({ position, piloteId, points, victoires, pole }) {
    this.position = position;
    this.piloteId = piloteId;
    this.points = points;
    this.victoires = victoires;
    this.pole = pole;
  }

  toJSON() {
    return {
      position: this.position, piloteId: this.piloteId,
      points: this.points, victoires: this.victoires, pole: this.pole,
    };
  }
}
