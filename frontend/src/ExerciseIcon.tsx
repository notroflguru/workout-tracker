import seed from "./seed.json";

const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/[\s-]+/g, "")
    .replace(/s$/, "");

// Each row of the sprite holds four exercises in order of their original IDs.
const positions = new Map(
  seed
    .filter(({ id }) => id >= 1 && id <= 12)
    .map(({ name, id }) => [
      normalize(name),
      ((id - 1) % 4) * (100 / 3) + "% " + Math.floor((id - 1) / 4) * 50 + "%",
    ]),
);

export function ExerciseIcon({ name }: { name: string }) {
  const position = positions.get(normalize(name));
  return position ? (
    <span
      aria-hidden="true"
      className="exercise-icon"
      style={{ backgroundPosition: position }}
    />
  ) : (
    <span aria-hidden="true" className="exercise-icon initial">
      {Array.from(name.trim())[0]?.toUpperCase()}
    </span>
  );
}
