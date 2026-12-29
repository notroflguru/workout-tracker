import { useEffect, useState, useEffectEvent } from "react";
import { Download } from "lucide-react";
import { api, local, pretty, type Session } from "./model";
import { isMainLift, oneRepMax } from "./oneRepMax";

type HistorySet = {
  workoutId: number;
  date: string;
  exerciseOrder: number;
  setOrder: number;
  weight: number | null;
  reps: number;
  rir: string | null;
};

async function load(
  id: number,
  session: Session | null,
): Promise<HistorySet[]> {
  if (session) return api("workouts/exercises/" + id + "/history", session);
  return (await local.history())
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .flatMap((w) =>
      w.workoutExerciseResponseList
        .filter((e) => e.exerciseId === id)
        .flatMap((e) =>
          e.exerciseSetResponseList.map((s) => ({
            workoutId: w.id,
            date: w.date,
            exerciseOrder: e.orderNumber,
            setOrder: s.orderNumber,
            weight: s.weight,
            reps: s.reps,
            rir: s.rir,
          })),
        ),
    );
}

function download(id: number, rows: HistorySet[]) {
  const csv = [
    [
      "Дата",
      "ID тренировки",
      "№ упражнения",
      "Подход",
      "Вес (кг)",
      "Повторы",
      "RIR",
      ...(isMainLift(id) ? ["1ПМ (кг)"] : []),
    ],
    ...rows.map((s) => [
      s.date,
      s.workoutId,
      s.exerciseOrder,
      s.setOrder,
      s.weight,
      s.reps,
      s.rir,
      ...(isMainLift(id) ? [oneRepMax(id, s.weight, s.reps)] : []),
    ]),
  ]
    .map((row) => row.join(";"))
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "exercise-" + id + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function ExerciseHistory({
  id,
  session,
  fail,
}: {
  id: number;
  session: Session | null;
  fail: (e: unknown) => void;
}) {
  const [rows, setRows] = useState<HistorySet[]>();
  const [retry, again] = useState(0);
  const [error, setError] = useState(false);
  const [limit, more] = useState(5);
  const report = useEffectEvent(fail);
  useEffect(() => {
    let active = true;
    setError(false);
    setRows(undefined);
    load(id, session)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((e) => {
        if (active) {
          setError(true);
          report(e);
        }
      });
    return () => {
      active = false;
    };
  }, [id, session, retry]);
  const workouts = new Map<number, HistorySet[]>();
  for (const s of rows ?? []) {
    const group = workouts.get(s.workoutId);
    if (group) group.push(s);
    else workouts.set(s.workoutId, [s]);
  }
  const main = isMainLift(id);
  return (
    <section className="exercise-history">
      <div className="between">
        <h3>История</h3>
        {!!rows?.length && (
          <button className="link" onClick={() => download(id, rows)}>
            <Download />
            Скачать CSV
          </button>
        )}
      </div>
      {error ? (
        <button className="link" onClick={() => again(retry + 1)}>
          Повторить загрузку
        </button>
      ) : !rows ? (
        <p role="status">Загрузка…</p>
      ) : !rows.length ? (
        <p>Пока нет сохранённых подходов.</p>
      ) : (
        <>
          {main && (
            <details>
              <summary>Как считается 1ПМ</summary>
              <p>
                Среднее по семи формулам — Эпли, Бжицки, Лэндера, Ломбарди,
                Мэйхью, О’Коннора и Ватана. RIR не учитывается. Для одного
                повтора указан фактический вес. После 10 повторов оценка менее
                точна, с 37 повторов расчёт отключён.
              </p>
            </details>
          )}
          {[...workouts].slice(0, limit).map(([key, sets]) => (
            <div key={key}>
              <strong>{pretty(sets[0].date)}</strong>
              <table>
                <thead>
                  <tr>
                    <th>№</th>
                    <th>Вес, кг</th>
                    <th>Повт.</th>
                    <th>RIR</th>
                    {main && <th>1ПМ, кг</th>}
                  </tr>
                </thead>
                <tbody>
                  {sets.map((s, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{s.weight ?? "—"}</td>
                      <td>{s.reps}</td>
                      <td>{s.rir ?? "—"}</td>
                      {main && (
                        <td>
                          <b>{oneRepMax(id, s.weight, s.reps) ?? "—"}</b>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {workouts.size > limit && (
            <button className="link full" onClick={() => more(limit + 5)}>
              Показать ещё
            </button>
          )}
        </>
      )}
    </section>
  );
}
