import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { day, pretty, type Summary } from "./model";

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const shortDate = new Intl.DateTimeFormat("ru", {
  day: "numeric",
  month: "short",
});

export function Attendance({
  records,
  weekdaysOnly,
  select,
}: {
  records: Summary[];
  weekdaysOnly: boolean;
  select: (date: string) => void;
}) {
  const [offset, shift] = useState(0);
  const today = new Date();
  const first = new Date(today);
  first.setHours(12, 0, 0, 0);
  first.setDate(
    first.getDate() - ((first.getDay() + 6) % 7) - 21 + offset * 28,
  );
  const labels = weekdays.slice(0, weekdaysOnly ? 5 : 7);
  const dates = Array.from({ length: 28 }, (_, i) => {
    const date = new Date(first);
    date.setDate(first.getDate() + i);
    return date;
  }).filter((_, i) => i % 7 < labels.length);
  const end = dates[dates.length - 1];
  const visits = new Set(records.map((w) => w.date));
  const startYear =
    first.getFullYear() === end.getFullYear() ? "" : " " + first.getFullYear();
  return (
    <section className="attendance" aria-label="Календарь тренировок">
      <div className="between">
        <h2 aria-live="polite">
          {shortDate.format(first)}
          {startYear} – {shortDate.format(end)} {end.getFullYear()}
        </h2>
        <div className="arrows">
          <button
            aria-label="Предыдущие 4 недели"
            onClick={() => shift(offset - 1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            aria-label="Следующие 4 недели"
            disabled={!offset}
            onClick={() => shift(offset + 1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      <div
        className="days"
        style={{
          gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))`,
        }}
      >
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
        {dates.map((date) => {
          const iso = day(date);
          const visited = visits.has(iso);
          return (
            <button
              key={iso}
              data-date={iso}
              className={visited ? "visited" : ""}
              aria-current={iso === day(today) ? "date" : undefined}
              aria-label={
                pretty(iso) +
                (visited ? ", была тренировка" : ", нет тренировок")
              }
              onClick={() => select(iso)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span>Была тренировка</span>
        <span>Нет тренировки</span>
      </div>
    </section>
  );
}
