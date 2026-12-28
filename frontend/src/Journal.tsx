import { useEffect, useEffectEvent, useState } from "react";
import { ChevronRight, Copy } from "lucide-react";
import { api, pretty, type Workout, type Summary, type Session } from "./model";

type Sets =
  Workout["workoutExerciseResponseList"][number]["exerciseSetResponseList"];

// Group adjacent sets only, keeping changes of weight and sequence intact.
export function compact(sets: Sets, withUnits = false) {
  const groups: {
    weight: number | null;
    runs: { reps: number; count: number }[];
  }[] = [];
  for (const { weight, reps } of sets) {
    if (groups.at(-1)?.weight !== weight) groups.push({ weight, runs: [] });
    const runs = groups.at(-1)!.runs;
    const last = runs.at(-1);
    if (last?.reps === reps) last.count++;
    else runs.push({ reps, count: 1 });
  }
  return groups
    .map(({ weight, runs }) => {
      const counted = runs.some((r) => r.count > 1);
      const pattern = runs
        .map((r) => (counted ? r.count : "") + "x" + r.reps)
        .join(" ");
      return weight === null
        ? pattern
        : weight + (withUnits ? " кг " : " ") + pattern;
    })
    .join(" · ");
}

type Props = {
  session: Session | null;
  records: Summary[];
  open: (w: Workout) => void;
  fail: (e: unknown) => void;
};

// The API returns only dates and IDs. Share detail requests for the lifetime
// of this particular history list, including in-flight requests.
const details = new WeakMap<Summary, Promise<Workout>>();
function resolveWorkout(record: Summary, session: Session | null) {
  if ("workoutExerciseResponseList" in record)
    return Promise.resolve(record as Workout);
  const cached = details.get(record);
  if (cached) return cached;
  const request = api<Workout>("workouts/" + record.id, session).catch(
    (error) => {
      details.delete(record);
      throw error;
    },
  );
  details.set(record, request);
  return request;
}

export function Previous({
  onCopy,
  exerciseId,
  date,
  records,
  session,
  fail,
}: Omit<Props, "open"> & {
  exerciseId: number;
  date: string;
  onCopy: (sets: Sets) => void;
}) {
  const [match, show] = useState<{ date: string; sets: Sets }>();
  const [limit, extend] = useState(12);
  const [more, setMore] = useState(false);
  const report = useEffectEvent(fail);
  useEffect(() => {
    let active = true;
    show(undefined);
    setMore(false);
    async function find() {
      let checked = 0;
      for (const record of records) {
        if (record.date > date) continue;
        if (session && checked++ >= limit) {
          setMore(true);
          return;
        }
        const w = await resolveWorkout(record, session);
        if (!active) return;
        const sets = w.workoutExerciseResponseList
          .filter((e) => e.exerciseId === exerciseId)
          .flatMap((e) => e.exerciseSetResponseList);
        if (sets.length) {
          show({ date: w.date, sets });
          return;
        }
      }
    }
    find().catch((e) => {
      if (active) report(e);
    });
    return () => {
      active = false;
    };
  }, [records, session, exerciseId, date, limit]);
  if (more)
    return (
      <button className="link" onClick={() => extend(limit + 12)}>
        Искать в более ранних тренировках
      </button>
    );
  if (!match) return null;
  const when = new Date(match.date + "T12:00").toLocaleDateString("ru", {
    day: "numeric",
    month: "short",
    ...(date.slice(0, 4) !== match.date.slice(0, 4) ? { year: "numeric" } : {}),
  });
  return (
    <button
      type="button"
      className="previous"
      title="Скопировать вес и повторы без RIR"
      aria-label={`Скопировать подходы за ${when}: ${compact(match.sets, true)} без RIR`}
      onClick={() => onCopy(match.sets)}
    >
      <small>В прошлый раз · {when}</small>
      <b>{compact(match.sets, true)}</b>
      <Copy size={16} aria-hidden="true" />
    </button>
  );
}
export function Journal({ session, records, open, fail }: Props) {
  const [limit, more] = useState(6);
  return (
    <div className="journal">
      {records.slice(0, limit).map((record) => (
        <Entry
          key={record.id}
          record={record}
          session={session}
          open={open}
          fail={fail}
        />
      ))}
      {records.length > limit && (
        <button className="link full" onClick={() => more(limit + 6)}>
          Показать ещё
        </button>
      )}
    </div>
  );
}
function Entry({
  record,
  session,
  open,
  fail,
}: Omit<Props, "records"> & { record: Summary }) {
  const [data, setData] = useState<Workout>();
  const [error, setError] = useState(false);
  const [retry, again] = useState(0);
  const complete =
    "workoutExerciseResponseList" in record ? (record as Workout) : undefined;
  useEffect(() => {
    if (complete || !session) return;
    let live = true;
    setError(false);
    resolveWorkout(record, session)
      .then((w) => {
        if (live) setData(w);
      })
      .catch((e) => {
        if (live) {
          setError(true);
          fail(e);
        }
      });
    return () => {
      live = false;
    };
  }, [record, session, retry]);
  const w = complete ?? data;
  return (
    <button
      className="entry"
      disabled={!w && !error}
      onClick={() => (w ? open(w) : again(retry + 1))}
    >
      <span className="between">
        <strong>{pretty(record.date)}</strong>
        <ChevronRight />
      </span>
      {w ? (
        w.workoutExerciseResponseList.map((e) => (
          <span className="line" key={e.id}>
            <span>{e.exerciseName}</span>
            <b>{compact(e.exerciseSetResponseList)}</b>
          </span>
        ))
      ) : (
        <small>{error ? "Повторить загрузку" : "Загрузка…"}</small>
      )}
    </button>
  );
}
