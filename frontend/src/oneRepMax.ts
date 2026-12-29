// IDs from the seeded catalog, shared by guest and signed-in workouts.
export const isMainLift = (id: number) => [1, 2, 3].includes(id);

export function oneRepMax(id: number, weight: number | null, reps: number) {
  // Brzycki's denominator becomes zero at 37 reps.
  if (
    !isMainLift(id) ||
    !weight ||
    weight <= 0 ||
    !Number.isFinite(weight) ||
    !Number.isInteger(reps) ||
    reps < 1 ||
    reps >= 37
  )
    return null;
  if (reps === 1) return weight;
  const estimates = [
    weight * (1 + reps / 30), // Epley
    (weight * 36) / (37 - reps), // Brzycki
    (weight * 100) / (101.3 - 2.67123 * reps), // Lander
    weight * reps ** 0.1, // Lombardi
    (weight * 100) / (52.2 + 41.9 * Math.exp(-0.055 * reps)), // Mayhew
    weight * (1 + 0.025 * reps), // O'Connor
    (weight * 100) / (48.8 + 53.8 * Math.exp(-0.075 * reps)), // Wathan
  ];
  return (
    Math.round(
      (estimates.reduce((sum, value) => sum + value, 0) / estimates.length) *
        10,
    ) / 10
  );
}
