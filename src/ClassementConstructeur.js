export default class ClassementConstructeur {
  constructor({ position, equipeId, points, victoires }) {
    this.position = position;
    this.equipeId = equipeId;
    this.points = points;
    this.victoires = victoires;
  }

  toJSON() {
    return { position: this.position, equipeId: this.equipeId, points: this.points, victoires: this.victoires };
  }
}
