import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { day, pretty, type Summary } from "./model";

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const monthName = new Intl.DateTimeFormat("ru", { month: "long" });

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
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1, 12);
  const year = first.getFullYear();
  const month = first.getMonth();
  const leading = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0, 12).getDate();
  const weeks = Math.ceil((leading + length) / 7);
  const labels = weekdays.slice(0, weekdaysOnly ? 5 : 7);
  const dates = Array.from({ length: weeks * 7 }, (_, i) =>
    new Date(year, month, 1 - leading + i, 12),
  ).filter((_, i) => i % 7 < labels.length);
  const visits = new Set(records.map((w) => w.date));
  const title = monthName.format(first);
  return (
    <section className="attendance" aria-label="Календарь тренировок">
      <div className="between">
        <h2 aria-live="polite">
          {title[0].toUpperCase() + title.slice(1)} {year}
        </h2>
        <div className="arrows">
          <button
            aria-label="Предыдущий месяц"
            onClick={() => shift(offset - 1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            aria-label="Следующий месяц"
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
              data-adjacent={date.getMonth() !== month || undefined}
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
