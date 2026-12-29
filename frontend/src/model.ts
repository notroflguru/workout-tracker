import { get, set, del, update } from "idb-keyval";
export type User = {
  id: number;
  login: string;
  name: string | null;
  email: string;
  role: "USER" | "ADMIN";
};
export type Session = { token: string; user: User };
export const muscles = {
  TRICEPS: "Трицепс",
  BICEPS: "Бицепс",
  FRONT_DELTS: "Передние дельты",
  SIDE_DELTS: "Средние дельты",
  BACK_DELTS: "Задние дельты",
  TRAPS: "Трапеция",
  RHOMBOIDS: "Ромбовидные",
  LATS: "Широчайшие",
  CHEST: "Грудь",
  ABS: "Пресс",
  QUADRICEPS: "Квадрицепс",
  HAMSTRINGS: "Бицепс бедра",
  GLUTES: "Ягодицы",
  ADDUCTORS: "Приводящие",
  CALVES: "Икры",
  SPINAL_ERECTORS: "Разгибатели спины",
  BRACHIORADIALIS: "Плечелучевая",
  BRACHIALIS: "Брахиалис",
  ABDUCTORS: "Отводящие",
  FOREARMS: "Предплечья",
};
export type Muscle = keyof typeof muscles;
export type Exercise = {
  id: number;
  name: string;
  muscleList: Muscle[];
  description?: string;
};
export type Summary = { id: number; date: string };
export type Workout = Summary & {
  notes: string | null;
  workoutExerciseResponseList: {
    id: number;
    exerciseId: number;
    exerciseName: string;
    orderNumber: number;
    exerciseSetResponseList: {
      id: number;
      weight: number | null;
      reps: number;
      rir: string | null;
      orderNumber: number;
    }[];
  }[];
};
export type Row = { done?: boolean; weight: string; reps: string; rir: string };
export type Draft = {
  id?: number;
  date: string;
  notes: string;
  items: { id: number; name: string; sets: Row[] }[];
  uncertain?: boolean;
  originalItems?: string;
};
export const blank = (): Row => ({ weight: "", reps: "", rir: "" });
export const day = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const weekday = (s: string) =>
  s ? new Date(s + "T12:00").toLocaleDateString("ru", { weekday: "long" }) : "";
export function pretty(s: string) {
  if (!s) return "Без даты";
  const date = new Date(s + "T12:00").toLocaleDateString("ru", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return date + " · " + weekday(s);
}
export function edit(w: Workout): Draft {
  return {
    id: w.id,
    date: w.date,
    notes: w.notes ?? "",
    items: w.workoutExerciseResponseList.map((e) => ({
      id: e.exerciseId,
      name: e.exerciseName,
      sets: e.exerciseSetResponseList.map((s) => ({
        weight: String(s.weight ?? ""),
        reps: String(s.reps),
        rir: s.rir ?? "",
      })),
    })),
  };
}
export function payload(d: Draft) {
  if (!d.date || !d.items.length)
    throw Error("Укажите дату и добавьте упражнение");
  return {
    date: d.date,
    notes: d.notes,
    workoutExerciseRequestList: d.items.map((e) => ({
      exerciseId: e.id,
      exerciseSetRequestList: e.sets.map((s, i) => {
        const weight = s.weight.replace(",", ".");
        const error = (msg: string) => {
          throw Error(e.name + ", подход " + (i + 1) + ". " + msg);
        };
        if (!/^\d+$/.test(s.reps) || +s.reps < 1 || +s.reps > 2147483647)
          error("Укажите целое число повторений больше нуля");
        if (weight && (!/^\d{1,17}(\.\d{1,2})?$/.test(weight) || +weight <= 0))
          error("Укажите положительный вес с точностью до 0,01 кг");
        const [a, b] = s.rir.split("-").map(Number);
        if (s.rir && (!/^\d{1,2}(-\d{1,2})?$/.test(s.rir) || a > b))
          error("RIR — число от 0 до 99 или диапазон, например 1-2");
        return {
          weight: weight ? +weight : null,
          reps: +s.reps,
          rir: s.rir || null,
        };
      }),
    })),
  };
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  session: Session | null,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      ...(session ? { Authorization: "Bearer " + session.token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw new ApiError(
      res.status,
      data?.errors
        ? Object.values(data.errors).join(". ")
        : data?.message ||
            "Сервер недоступен или запрос отклонён (" + res.status + ")",
    );
  if (!data) throw Error("Сервер не вернул данные");
  return data;
}
export const local = {
  draft: (key: string) => get<Draft>(key),
  save: (key: string, d: Draft | null) => (d ? set(key, d) : del(key)),
  history: async () => (await get<Workout[]>("guest-history")) ?? [],
  remove: (id: number) =>
    update<Workout[]>(
      "guest-history",
      (list) => list?.filter((x) => x.id !== id) ?? [],
    ),
  async finish(d: Draft) {
    const id = d.id ?? Date.now();
    const w: Workout = {
      id,
      date: d.date,
      notes: d.notes,
      workoutExerciseResponseList: payload(d).workoutExerciseRequestList.map(
        (e, i) => ({
          id: i + 1,
          exerciseId: e.exerciseId,
          exerciseName: d.items[i].name,
          orderNumber: i + 1,
          exerciseSetResponseList: e.exerciseSetRequestList.map((s, j) => ({
            ...s,
            id: j + 1,
            orderNumber: j + 1,
          })),
        }),
      ),
    };
    await update<Workout[]>("guest-history", (list) => [
      w,
      ...(list ?? []).filter((x) => x.id !== id),
    ]);
    return w;
  },
};
