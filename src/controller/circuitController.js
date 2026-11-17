import Circuit from '../Circuit.js';

// Récupérer tous les circuits
export const getAllCircuits = (req, res, f1Data) => {
  const circuits = (f1Data.circuits || []).map(c => new Circuit(c));
  res.status(200).json(circuits.map(c => c.toJSON()));
};

// Récupérer un circuit par son ID
export const getCircuitById = (req, res, f1Data) => {
  const circuitId = req.params.id;
  const rawCircuit = (f1Data.circuits || []).find(c => c.id === circuitId);

  if (!rawCircuit) {
    return res.status(404).json({ error: "Circuit introuvable" });
  }

  const circuit = new Circuit(rawCircuit);
  res.status(200).json(circuit.toJSON());
};