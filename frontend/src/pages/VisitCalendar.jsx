import { useState } from "react";
import "./VisitTools.css";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const labels = {
  available: "Available",
  full: "Full",
  none: "No slots",
  past: "Past"
};

const manilaDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

const monthHeading = new Intl.DateTimeFormat("en-PH", {
  month: "long",
  year: "numeric",
  timeZone: "UTC"
});

export default function VisitCalendar({ schedules, date, onDateChange, month: requestedMonth, onMonthChange, changingMonthDisabled }) {
  const today = manilaDate.format(new Date());
  const [localMonth, setLocalMonth] = useState(today.slice(0, 7));
  const month = requestedMonth || localMonth;
  function setMonth(value) {
    setLocalMonth(value);
    onMonthChange?.(value);
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  const remainingByDay = new Map();

  for (const schedule of schedules) {
    const key = schedule.appointment_date;
    const remaining = Number(schedule.remaining_slots);
    remainingByDay.set(key, (remainingByDay.get(key) || 0) + remaining);
  }

  function moveMonth(offset) {
    const nextMonth = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    setMonth(nextMonth.toISOString().slice(0, 7));
    onDateChange("");
  }

  function goToToday() {
    setMonth(today.slice(0, 7));
    onDateChange(today);
  }

  return (
    <section className="visit-panel" aria-label="Appointment availability calendar">
      <header className="visit-toolbar">
        <h3>{monthHeading.format(firstDay)}</h3>
        <div className="visit-controls">
          <button type="button" aria-label="Previous month" disabled={changingMonthDisabled} onClick={() => moveMonth(-1)}>
            ‹
          </button>
          <button type="button" disabled={changingMonthDisabled} onClick={goToToday}>Today</button>
          <button type="button" aria-label="Next month" disabled={changingMonthDisabled} onClick={() => moveMonth(1)}>
            ›
          </button>
        </div>
      </header>

      <ul className="visit-legend" aria-label="Availability legend">
        {Object.entries(labels).map(([status, label]) => (
          <li key={status}>
            <span className={`visit-tag visit-${status}`}>{label}</span>
          </li>
        ))}
        <li><span className="visit-tag visit-today">Today</span></li>
      </ul>

      <div className="visit-days">
        {weekdays.map((day) => (
          <strong className="visit-weekday" key={day}>{day}</strong>
        ))}

        {Array.from({ length: firstDay.getUTCDay() }, (_, index) => (
          <span key={`blank-${index}`} aria-hidden="true" />
        ))}

        {Array.from({ length: daysInMonth }, (_, index) => {
          const day = index + 1;
          const dayKey = `${month}-${String(day).padStart(2, "0")}`;
          const remaining = remainingByDay.get(dayKey);

          let status = "none";

          if (dayKey < today) {
            status = "past";
          } else if (remainingByDay.has(dayKey)) {
            status = remaining > 0 ? "available" : "full";
          }

          const isToday = dayKey === today;
          const description = status === "available"
            ? `${remaining} slots available`
            : labels[status];

          return (
            <button
              type="button"
              key={dayKey}
              className={`visit-day visit-${status}${isToday ? " visit-today" : ""}`}
              aria-label={`${dayKey}, ${description}`}
              aria-pressed={dayKey === date}
              aria-current={isToday ? "date" : undefined}
              disabled={status === "past"}
              onClick={() => onDateChange(dayKey)}
            >
              <strong>{day}</strong>
              <span>{status === "available" ? `${remaining} left` : labels[status]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
