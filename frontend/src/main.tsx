import {
  Fragment,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import {
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Dumbbell,
  History,
  House,
  Plus,
  UserRound,
  X,
  ArrowRight,
  Check,
  Trash2,
  Pencil,
  ArrowUp,
  ArrowDown,
  Search,
  NotebookPen,
  LogIn,
} from "lucide-react";
import {
  api,
  ApiError,
  blank,
  day,
  edit,
  local,
  muscles,
  payload,
  pretty,
  weekday,
  type Draft,
  type Exercise,
  type Session,
  type Summary,
  type Workout,
} from "./model";
import { ExerciseHistory } from "./ExerciseHistory";
import { oneRepMax } from "./oneRepMax";
import seed from "./seed.json";
import { ExerciseIcon } from "./ExerciseIcon";
import { Attendance } from "./Attendance";
import { Journal, Previous } from "./Journal";
import { Account, Auth } from "./account";
import "@fontsource-variable/manrope";
import "./style.css";

const tabs = [
  ["Главная", House],
  ["История", History],
  ["Упражнения", Dumbbell],
  ["Профиль", UserRound],
] as const;
const fallback = seed as Exercise[];
function App() {
  const [session, change] = useState<Session | null>(() =>
    JSON.parse(localStorage.getItem("session") || "null"),
  );
  function login(s: Session | null) {
    if (s) localStorage.setItem("session", JSON.stringify(s));
    else localStorage.removeItem("session");
    change(s);
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === "session") change(JSON.parse(e.newValue || "null"));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <Tracker
      key={session?.user.id ?? "guest"}
      session={session}
      login={login}
    />
  );
}

function Tracker({
  session,
  login,
}: {
  session: Session | null;
  login: (s: Session | null) => void;
}) {
  const owner = session?.user.id ?? "guest";
  const key = "draft:" + owner;
  const [draft, setDraft] = useState<Draft | null>(null),
    [ready, readySet] = useState(false),
    [saved, status] = useState(""),
    [page, go] = useState(0);
  const [history, list] = useState<Summary[]>([]),
    [detail, show] = useState<Workout | null>(null),
    [catalog, fill] = useState<Exercise[]>(session ? [] : fallback);
  const [modal, open] = useState<ReactNode>(null),
    [auth, sign] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [notice, notify] = useState("");
  const [online, connect] = useState(navigator.onLine),
    [refresh, reload] = useState(0),
    [loading, load] = useState(true);
  const calendarKey = "weekdaysOnly:" + owner;
  const [weekdaysOnly, setWeekdaysOnly] = useState(
    () => localStorage.getItem(calendarKey) === "true",
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const invalidRange = !!(from && to && from > to);
  const filter = new URLSearchParams({
    ...(from && { from }),
    ...(to && { to }),
  }).toString();
  const [matches, setMatches] = useState<{ query: string; rows: Summary[] }>();
  const saving = useRef(0);
  const writing = useRef(Promise.resolve());
  function fail(e: unknown) {
    if (session && e instanceof ApiError && [401, 403].includes(e.status)) {
      sign(true);
      warn("Войдите снова для доступа к аккаунту");
      return;
    }
    warn(
      e instanceof TypeError
        ? "Нет связи с сервером. Проверьте подключение."
        : e instanceof Error
          ? e.message
          : "Ошибка операции",
    );
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  function navigate(i: number) {
    if (busy) return;
    go(i);
    open(null);
    show(null);
    warn("");
    setFrom("");
    setTo("");
    window.scrollTo(0, 0);
  }
  function change(d: Draft | null) {
    setDraft(d);
    status("Сохранение…");
    const n = ++saving.current;
    const pending = local.save(key, d);
    writing.current = pending;
    pending.then(
      () => {
        if (saving.current === n) status("Сохранено на устройстве");
      },
      () => {
        if (saving.current === n) status("Ошибка записи в IndexedDB");
      },
    );
    return pending;
  }
  useEffect(() => {
    local
      .draft(key)
      .then((d) => {
        if (d) {
          setDraft(d);
          status("Сохранено на устройстве");
        }
        readySet(true);
      })
      .catch(() =>
        warn(
          "Не удалось открыть IndexedDB. Разрешите хранение данных и перезагрузите страницу.",
        ),
      );
    const sync = () => connect(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  useEffect(() => {
    let live = true;
    async function init() {
      load(true);
      if (!session) {
        const data = await local.history();
        if (live) list(data);
        return;
      }
      const cached = await get<Exercise[]>("catalog");
      if (cached && live) fill(cached);
      if (!online) return;
      await Promise.all([
        api<Exercise[]>("exercises", null).then((rows) => {
          if (live) fill(rows);
          return set("catalog", rows);
        }),
        api<Summary[]>("workouts", session).then((data) => {
          if (live) list(data);
        }),
      ]);
    }
    init()
      .catch((e) => {
        if (live) fail(e);
      })
      .finally(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [session, online, refresh]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    setMatches(undefined);
    if (!session || !online || !filter || invalidRange) return;
    let active = true;
    const timer = setTimeout(() => {
      api<Summary[]>("workouts?" + filter, session)
        .then((rows) => {
          if (!active) return;
          // Keep the journal's cached details when a summary hasn't changed.
          const known = new Map(history.map((w) => [w.id, w]));
          setMatches({
            query: filter,
            rows: rows
              .map((w) => {
                const cached = known.get(w.id);
                return cached?.date === w.date ? cached : w;
              })
              .sort(newestFirst),
          });
        })
        .catch((e) => {
          if (active) fail(e);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [session, online, filter, invalidRange, refresh, history]);
  const sorted = useMemo(() => [...history].sort(newestFirst), [history]);
  function start(e?: Exercise) {
    const d = draft ?? { date: day(), items: [], notes: "" };
    if (e)
      change({
        ...d,
        items: [...d.items, { id: e.id, name: e.name, sets: [blank()] }],
      });
    else if (!draft) change(d);
    navigate(4);
  }
  function finish(d: Draft) {
    run(async () => {
      const body = payload(d);
      if (session && !navigator.onLine)
        throw Error(
          "Для отправки нужна сеть. Черновик останется на устройстве.",
        );
      if (
        d.uncertain &&
        !confirm(
          "Предыдущая отправка могла пройти. Вы проверили историю? Повторить отправку?",
        )
      )
        return;
      await writing.current;
      if (session && !d.id) await change({ ...d, uncertain: true });
      let result: Workout;
      try {
        if (!session) result = await local.finish(d);
        else if (!d.id)
          result = await api<Workout>("workouts", session, "POST", body);
        else if (
          d.originalItems ===
          JSON.stringify(d.items, (key, value) =>
            key === "done" ? undefined : value,
          )
        )
          result = await api<Workout>("workouts/" + d.id, session, "PATCH", {
            date: d.date,
            notes: d.notes,
          });
        else
          result = await api<Workout>("workouts/" + d.id, session, "PUT", body);
      } catch (e) {
        if (e instanceof ApiError && e.status < 500)
          await change({ ...d, uncertain: false });
        throw e;
      }
      await change(null);
      list([result, ...history.filter((x) => x.id !== result.id)]);

      navigate(1);
      show(result);
      notify(session ? "Тренировка сохранена" : "Сохранено в гостевом журнале");
    });
  }
  function exercises(pick = false) {
    return (
      <Catalog
        remote={!!session && online}
        data={catalog}
        pick={pick}
        choose={(e) => (pick ? start(e) : inspect(e))}
      />
    );
  }
  function inspect(e: Exercise) {
    run(async () => {
      const info = e.description
        ? e
        : await api<Exercise>("exercises/" + e.id, null);
      open(
        <>
          <h2 className="exercise-title">
            <ExerciseIcon name={info.name} />
            {info.name}
          </h2>
          <p>{info.description}</p>
          <p>{labels(info)}</p>
          <button
            className="primary"
            disabled={!ready}
            onClick={() => start(e)}
          >
            <Plus />
            Добавить в тренировку
          </button>
          <ExerciseHistory id={info.id} session={session} fail={fail} />
        </>,
      );
    });
  }
  function createExercise() {
    if (!session) {
      sign(true);
      return;
    }
    open(
      <NewExercise
        session={session}
        done={(e) => {
          const next = [...catalog, e].sort((a, b) =>
            a.name.localeCompare(b.name),
          );
          fill(next);
          set("catalog", next).catch(() =>
            warn("Не удалось обновить локальный каталог"),
          );
          open(null);
          notify("Упражнение добавлено");
        }}
        expired={() => {
          open(null);
          sign(true);
        }}
      />,
    );
  }
  const loginButton = (
    <button className="primary" onClick={() => sign(true)}>
      <LogIn />
      Войти в аккаунт
    </button>
  );
  const empty = (
    <div className="empty">
      <b>
        {loading
          ? "Загрузка…"
          : session && !online
            ? "История доступна онлайн"
            : filter
              ? "За этот период нет тренировок"
              : "Здесь пока пусто"}
      </b>
      {!loading && !filter && (
        <small>Завершённые тренировки появятся здесь</small>
      )}
    </div>
  );
  const last =
    matches?.query === filter
      ? matches.rows
      : sorted.filter(
          (w) => (!from || w.date >= from) && (!to || w.date <= to),
        );
  const nav = (
    <nav>
      {tabs.map(([name, Icon], i) => (
        <Fragment key={name}>
          {i === 2 && (
            <button
              className="new"
              aria-label={
                page === 4
                  ? "Добавить из каталога"
                  : draft
                    ? "Открыть тренировку"
                    : "Новая тренировка"
              }
              disabled={!ready || busy}
              onClick={() =>
                page === 4
                  ? open(
                      <>
                        <h2>Добавить упражнение</h2>
                        {exercises(true)}
                      </>,
                    )
                  : start()
              }
            >
              <Plus />
            </button>
          )}
          <button
            aria-current={page === i ? "page" : undefined}
            onClick={() => navigate(i)}
          >
            <Icon />
            {name}
          </button>
        </Fragment>
      ))}{" "}
    </nav>
  );
  return (
    <>
      <header>
        <div className="wrap">
          <button className="logo" onClick={() => navigate(0)}>
            <img src="/icon.svg" alt="" />
            tracker
          </button>
          {nav}
          <button
            className="avatar"
            onClick={() => (session ? navigate(3) : sign(true))}
          >
            <UserRound />
            <span>
              {session
                ? session.user.name?.trim() || session.user.login
                : "Войти"}
            </span>
          </button>
        </div>
      </header>
      <main className="wrap">
        {!online && (
          <p className="alert">
            <CloudOff />
            Нет сети · Черновики доступны локально
          </p>
        )}
        {error && !auth && (
          <div className="alert" role="alert">
            {error}
            <button
              onClick={() => {
                warn("");
                reload(refresh + 1);
              }}
            >
              Обновить
            </button>
            <button aria-label="Закрыть" onClick={() => warn("")}>
              <X />
            </button>
          </div>
        )}

        {page === 0 && (
          <div className="home">
            <div className="today">
              <h1>
                <strong>{day().slice(-2)}</strong>
                <span>
                  {pretty(day()).split(" ")[1]}
                  <small>{weekday(day())}</small>
                </span>
              </h1>
              {draft && (
                <div className="draft">
                  Черновик · {pretty(draft.date)} · Упражнений:{" "}
                  {draft.items.length}
                </div>
              )}
              <button
                className="start"
                disabled={!ready || busy}
                onClick={() => start()}
              >
                {draft ? "Продолжить" : "Начать тренировку"}
                <ArrowRight />
              </button>
            </div>
            {loading && !history.length ? (
              <small>Загрузка календаря…</small>
            ) : session && !history.length && (!online || error) ? (
              <small>Календарь недоступен</small>
            ) : (
              <Attendance
                records={history}
                weekdaysOnly={weekdaysOnly}
                select={(date) => {
                  navigate(1);
                  setFrom(date);
                  setTo(date);
                }}
              />
            )}
            <div className="pass">
              <span>Абонемент</span>
              <span>—</span>
            </div>
          </div>
        )}
        {page === 1 && !detail && (
          <div className="narrow">
            <div className="heading">
              <h1>История</h1>
              <button
                className="link"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  if (!filter) reload(refresh + 1);
                }}
              >
                {filter ? "Сбросить" : "Обновить"}
              </button>
            </div>
            <div className="period">
              <label>
                С
                <input
                  type="date"
                  aria-label="Дата начала"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                По
                <input
                  type="date"
                  aria-label="Дата окончания"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
            </div>
            {invalidRange ? (
              <p role="alert" className="alert">
                Дата начала позже даты окончания
              </p>
            ) : last.length ? (
              <Journal
                key={filter + ":" + refresh}
                session={session}
                records={last}
                open={(w) => {
                  show(w);
                  window.scrollTo(0, 0);
                }}
                fail={fail}
              />
            ) : (
              empty
            )}
          </div>
        )}
        {page === 1 && detail && (
          <div className="narrow">
            <button className="link" onClick={() => show(null)}>
              <ChevronLeft />
              История
            </button>
            <h1>{pretty(detail.date)}</h1>
            {detail.notes && <p>{detail.notes}</p>}
            <div className="details">
              {detail.workoutExerciseResponseList.map((e) => (
                <section key={e.id}>
                  <h2 className="exercise-title">
                    <ExerciseIcon name={e.exerciseName} />
                    {e.exerciseName}
                  </h2>
                  {e.exerciseSetResponseList.map((s) => (
                    <p key={s.id}>
                      {s.orderNumber}.{" "}
                      {s.weight !== null && (
                        <>
                          <b className="load">{s.weight} кг</b> ×{" "}
                        </>
                      )}
                      {s.reps} повт. {s.rir && " · RIR " + s.rir}
                    </p>
                  ))}
                </section>
              ))}
            </div>
            <div className="between">
              <button
                className="primary"
                disabled={!ready}
                onClick={() => {
                  if (draft && draft.id !== detail.id) {
                    warn("Сначала завершите или удалите текущий черновик");
                    return;
                  }
                  if (!draft) {
                    const original = edit(detail);
                    change({
                      ...original,
                      originalItems: JSON.stringify(original.items),
                    });
                  }
                  navigate(4);
                }}
              >
                <Pencil />
                Редактировать
              </button>
              <button
                className="danger"
                disabled={busy || draft?.id === detail.id}
                onClick={() => {
                  if (confirm("Удалить тренировку из истории?"))
                    run(async () => {
                      if (session)
                        await api("workouts/" + detail.id, session, "DELETE");
                      else await local.remove(detail.id);
                      list(history.filter((x) => x.id !== detail.id));
                      show(null);
                    });
                }}
              >
                <Trash2 />
                Удалить
              </button>
            </div>
          </div>
        )}
        {page === 2 && (
          <div className="narrow">
            <div className="heading">
              <h1>Упражнения</h1>
              <button
                className="primary"
                aria-label="Создать упражнение"
                onClick={createExercise}
              >
                <Plus />
              </button>
            </div>
            <section className="panel">{exercises()}</section>
          </div>
        )}
        {page === 3 && (
          <div className="narrow">
            <h1>Профиль</h1>
            <section className="panel">
              <h2>Календарь на главной</h2>
              <div className="week-options">
                {[false, true].map((short) => (
                  <button
                    key={String(short)}
                    aria-pressed={weekdaysOnly === short}
                    onClick={() => {
                      localStorage.setItem(calendarKey, String(short));
                      setWeekdaysOnly(short);
                    }}
                  >
                    {short ? "Пн–Пт" : "Пн–Вс"}
                  </button>
                ))}
              </div>
            </section>
            {session ? (
              <Account
                session={session}
                login={login}
                expired={() => sign(true)}
              />
            ) : (
              <section className="panel">
                <h2>Гостевой режим</h2>
                <p>
                  Тренировки и черновики гостя хранятся отдельно в этом
                  браузере. Они не переносятся в аккаунт. Чтобы вернуться к ним,
                  выйдите из аккаунта.
                </p>
                {loginButton}
              </section>
            )}
          </div>
        )}
        {page === 4 && draft && (
          <Editor
            inspect={(item) =>
              inspect(
                catalog.find((e) => e.id === item.id) ?? {
                  ...item,
                  muscleList: [],
                },
              )
            }
            d={draft}
            records={sorted}
            session={session}
            fail={fail}
            update={change}
            busy={busy}
            saved={saved}
            finish={() => finish(draft)}
            pick={() =>
              open(
                <>
                  <h2>Добавить упражнение</h2>
                  {exercises(true)}
                </>,
              )
            }
            discard={() => {
              if (confirm("Удалить черновик?"))
                run(async () => {
                  await change(null);
                  navigate(0);
                });
            }}
          />
        )}
      </main>
      {notice && (
        <div role="status" className="toast">
          <Check />
          {notice}
        </div>
      )}
      {(auth || modal) && (
        <Dialog
          close={() => {
            open(null);
            sign(false);
            warn("");
          }}
        >
          {auth ? (
            <Auth
              reason={error}
              login={(s) => {
                login(s);
                sign(false);
                warn("");
                notify("Вход выполнен");
              }}
            />
          ) : (
            modal
          )}
        </Dialog>
      )}
    </>
  );
}
function newestFirst(a: Summary, b: Summary) {
  return b.date.localeCompare(a.date) || b.id - a.id;
}

function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <button className="close" aria-label="Закрыть" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function labels(e: Exercise) {
  return e.muscleList.map((m) => muscles[m]).join(" · ");
}
function ExerciseRow({
  e,
  click,
  add,
  disabled,
}: {
  e: Exercise;
  click: () => void;
  add: boolean;
  disabled?: boolean;
}) {
  return (
    <button disabled={disabled} className="row" onClick={click}>
      <ExerciseIcon name={e.name} />
      <span>
        {e.name}
        <small>{labels(e)}</small>
      </span>
      {add ? <Plus /> : <ChevronRight />}
    </button>
  );
}
function Catalog({
  data,
  pick,
  choose,
  remote,
}: {
  data: Exercise[];
  pick: boolean;
  choose: (e: Exercise) => void;
  remote: boolean;
}) {
  const [q, query] = useState("");
  const [error, warn] = useState("");
  async function lookup() {
    try {
      choose(
        await api<Exercise>(
          "exercises/name/" + encodeURIComponent(q.trim()),
          null,
        ),
      );
    } catch (e) {
      warn(
        e instanceof ApiError && e.status === 404
          ? "Упражнение не найдено"
          : "Сервер недоступен",
      );
    }
  }
  const found = data.filter((e) =>
    (e.name + " " + labels(e)).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <label className="search">
        <Search />
        <input
          placeholder="Название или группа мышц"
          value={q}
          onChange={(e) => {
            query(e.target.value);
            warn("");
          }}
        />
      </label>
      {found.map((e) => (
        <ExerciseRow key={e.id} e={e} add={pick} click={() => choose(e)} />
      ))}
      {!found.length && (
        <>
          <p>{error || "В каталоге нет совпадений"}</p>
          {remote && q.trim() && (
            <button className="link" onClick={lookup}>
              Искать по точному названию на сервере
            </button>
          )}
        </>
      )}
    </>
  );
}

function Editor({
  inspect,
  d,
  records,
  session,
  fail,
  update,
  busy,
  saved,
  finish,
  pick,
  discard,
}: {
  inspect: (item: Draft["items"][number]) => void;
  d: Draft;
  records: Summary[];
  session: Session | null;
  fail: (e: unknown) => void;
  update: (d: Draft) => void;
  busy: boolean;
  saved: string;
  finish: () => void;
  pick: () => void;
  discard: () => void;
}) {
  function items(fn: (arr: Draft["items"]) => void) {
    const copy = structuredClone(d);
    fn(copy.items);
    update(copy);
  }
  return (
    <fieldset disabled={busy} className="narrow">
      <div className="heading">
        <h1>{d.id ? "Редактирование" : "Тренировка"}</h1>
        <button
          aria-label="Удалить черновик"
          className="danger"
          onClick={discard}
        >
          <Trash2 />
        </button>
      </div>
      <div className="between">
        <div>
          <input
            aria-label="Дата"
            type="date"
            value={d.date}
            onChange={(e) => update({ ...d, date: e.target.value })}
          />
          <small>{weekday(d.date)}</small>
        </div>
        <small role="status">{saved}</small>
      </div>
      {d.uncertain && (
        <p className="alert">Проверьте историю перед повторной отправкой.</p>
      )}
      {d.items.map((item, i) => (
        <section className="panel" key={i}>
          <div className="between">
            <h2>
              <button
                className="exercise-title"
                onClick={() => inspect(item)}
                aria-label={"История · " + item.name}
              >
                <ExerciseIcon name={item.name} />
                {item.name}
                <History />
              </button>
            </h2>
            <div className="arrows">
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  disabled={!d.items[i + n]}
                  aria-label={n < 0 ? "Выше" : "Ниже"}
                  onClick={() =>
                    items((a) => a.splice(i + n, 0, ...a.splice(i, 1)))
                  }
                >
                  {n < 0 ? <ArrowUp /> : <ArrowDown />}
                </button>
              ))}
              <button
                aria-label="Убрать упражнение"
                onClick={() => {
                  if (confirm("Убрать упражнение с подходами?"))
                    items((a) => a.splice(i, 1));
                }}
              >
                <X />
              </button>
            </div>
          </div>
          {!d.id && (
            <Previous
              key={item.id + ":" + d.date}
              onCopy={(sets) => {
                if (
                  item.sets.some((s) => s.weight || s.reps || s.rir) &&
                  !confirm(
                    "Заменить текущие подходы этого упражнения прошлыми? Поля RIR будут очищены.",
                  )
                )
                  return;
                items((a) => {
                  a[i].sets = sets.map((s) => ({
                    weight: String(s.weight ?? ""),
                    reps: String(s.reps),
                    rir: "",
                  }));
                });
              }}
              exerciseId={item.id}
              date={d.date}
              records={records}
              session={session}
              fail={fail}
            />
          )}
          <div className="set">
            <span>№</span>
            <span>Вес, кг</span>
            <span>Повторы</span>
            <span>RIR</span>
          </div>
          {item.sets.map((s, j) => {
            const estimate = oneRepMax(
              item.id,
              Number(s.weight.replace(",", ".")),
              Number(s.reps),
            );
            return (
              <div className={s.done ? "set done" : "set"} key={j}>
                <b>{j + 1}</b>
                {(["weight", "reps", "rir"] as const).map((f) => (
                  <input
                    key={f}
                    aria-label={f + " " + (j + 1)}
                    inputMode={
                      f === "weight"
                        ? "decimal"
                        : f === "reps"
                          ? "numeric"
                          : "text"
                    }
                    placeholder={f === "reps" ? "0" : "—"}
                    value={s[f]}
                    onChange={(e) =>
                      items((a) => (a[i].sets[j][f] = e.target.value))
                    }
                  />
                ))}
                <label className="set-check">
                  <input
                    type="checkbox"
                    checked={!!s.done}
                    aria-label={"Подход " + (j + 1) + " выполнен"}
                    onChange={(e) =>
                      items((a) => (a[i].sets[j].done = e.target.checked))
                    }
                  />
                </label>
                <button
                  aria-label="Удалить подход"
                  disabled={item.sets.length === 1}
                  onClick={() => items((a) => a[i].sets.splice(j, 1))}
                >
                  <X />
                </button>
                {estimate !== null && (
                  <small className="set-estimate">1ПМ ≈ {estimate} кг</small>
                )}
              </div>
            );
          })}
          <button
            className="link"
            onClick={() =>
              items((a) =>
                a[i].sets.push({ ...item.sets.at(-1)!, done: false }),
              )
            }
          >
            <Plus />
            Подход
          </button>
        </section>
      ))}
      <button className="outline full" onClick={pick}>
        <Plus />
        Добавить упражнение
      </button>
      <label>
        <NotebookPen /> Заметка
        <textarea
          maxLength={255}
          placeholder="Как прошла тренировка?"
          value={d.notes}
          onChange={(e) => update({ ...d, notes: e.target.value })}
        />
      </label>
      <small>
        Вес и RIR (повторения в запасе) необязательны. Для RIR можно указать
        диапазон, например 1-2.
      </small>
      <button
        className="primary full"
        disabled={!d.items.length}
        onClick={finish}
      >
        <Check />
        {busy
          ? "Сохранение…"
          : d.id
            ? "Сохранить изменения"
            : "Завершить тренировку"}
      </button>
    </fieldset>
  );
}
function NewExercise({
  session,
  done,
  expired,
}: {
  session: Session;
  done: (e: Exercise) => void;
  expired: () => void;
}) {
  const [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const name = String(fd.get("name")).trim(),
          description = String(fd.get("description")).trim(),
          muscleList = fd.getAll("muscleList");
        if (name.length < 5 || description.length < 5)
          return warn(
            "Название и описание должны содержать минимум 5 символов",
          );
        if (!muscleList.length || muscleList.length > 5)
          return warn("Выберите от 1 до 5 мышц");
        wait(true);
        try {
          done(
            await api<Exercise>("exercises", session, "POST", {
              name,
              description,
              muscleList,
            }),
          );
        } catch (e) {
          if (e instanceof ApiError && [401, 403].includes(e.status)) expired();
          else warn((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>Новое упражнение</h2>
      <label>
        Название
        <input name="name" required maxLength={63} minLength={5} />
      </label>
      <label>
        Описание
        <textarea name="description" required maxLength={255} minLength={5} />
      </label>
      <p>Группы мышц (1–5)</p>
      <div className="chips">
        {Object.entries(muscles).map(([v, l]) => (
          <label key={v}>
            <input type="checkbox" name="muscleList" value={v} />
            {l}
          </label>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary full">
        Добавить в общий каталог
      </button>
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
