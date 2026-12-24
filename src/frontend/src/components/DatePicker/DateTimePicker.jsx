import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { FaCalendarDays, FaChevronLeft, FaChevronRight, FaClock } from "react-icons/fa6";
import "./DatePicker.css";
import "./DateTimePicker.css";

const MONTHS_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

function parseDateTime(str) {
  if (!str) return { date: null, hour: "19", minute: "00" };
  const [datePart, timePart] = String(str).replace("T", " ").split(" ");
  if (!datePart) return { date: null, hour: "19", minute: "00" };
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh = "19", mm = "00"] = (timePart || "").split(":");
  return {
    date: y && m && d ? new Date(y, m - 1, d) : null,
    hour: String(hh).padStart(2, "0"),
    minute: String(mm).padStart(2, "0"),
  };
}

function toSqlDateTime(date, hour, minute) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d} ${hour}:${minute}:00`;
}

function formatDisplay(str) {
  const { date, hour, minute } = parseDateTime(str);
  if (!date) return "";
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}/${m}/${y} às ${hour}:${minute}`;
}

function isSameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function DateTimePicker({
  name,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = "DD/MM/AAAA às HH:MM",
}) {
  const parsed = parseDateTime(value);
  const selectedDate = parsed.date;
  const selectedHour = parsed.hour;
  const selectedMinute = parsed.minute;

  const [open, setOpen] = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() =>
    selectedDate ? selectedDate.getFullYear() : new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(() =>
    selectedDate ? selectedDate.getMonth() : new Date().getMonth(),
  );
  const [panelStyle, setPanelStyle] = useState({ position: "fixed", zIndex: 99999 });

  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const minD = minDate ? parseDateTime(minDate).date : null;
  const maxD = maxDate ? parseDateTime(maxDate).date : null;

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const PANEL_HEIGHT = 440;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < PANEL_HEIGHT && rect.top > PANEL_HEIGHT;

    setPanelStyle({
      position: "fixed",
      left: rect.left,
      width: Math.max(rect.width, 310),
      zIndex: 99999,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 8 }
        : { top: rect.bottom + 8 }),
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    const handler = (e) => {
      const clickedTrigger = triggerRef.current?.contains(e.target);
      const clickedPanel = panelRef.current?.contains(e.target);
      if (!clickedTrigger && !clickedPanel) {
        setOpen(false);
        setYearPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setYearPickerOpen(false);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [value]);

  const emitChange = (date, hour = selectedHour, minute = selectedMinute) => {
    onChange({ target: { name, value: toSqlDateTime(date, hour, minute) } });
  };

  const isDayDisabled = (date) => {
    if (maxD && date > maxD) return true;
    if (minD && date < minD) return true;
    return false;
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const buildDays = () => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(new Date(viewYear, viewMonth, d));
    return days;
  };

  const currentYear = today.getFullYear();
  const EVENT_YEARS = Array.from({ length: 6 }, (_, i) => currentYear + i);
  const days = buildDays();

  const panel = (
    <div
      ref={panelRef}
      className={`dp-panel ${open ? "dp-panel--open" : ""}`}
      style={panelStyle}
      role="dialog"
      aria-label="Selecionar data e horário"
    >
      <div className="dp-nav">
        <button type="button" className="dp-nav-arrow" onClick={prevMonth} aria-label="Mês anterior">
          <FaChevronLeft />
        </button>
        <button
          type="button"
          className="dp-nav-label"
          onClick={() => setYearPickerOpen((v) => !v)}
          aria-expanded={yearPickerOpen}
        >
          {MONTHS_PT[viewMonth]} {viewYear}
          <FaChevronRight
            className={`dp-nav-label-caret ${yearPickerOpen ? "dp-nav-label-caret--open" : ""}`}
          />
        </button>
        <button type="button" className="dp-nav-arrow" onClick={nextMonth} aria-label="Próximo mês">
          <FaChevronRight />
        </button>
      </div>

      {yearPickerOpen ? (
        <div className="dp-year-list-wrap">
          <div className="dp-year-list-hint">Selecione o ano</div>
          <div className="dp-year-list dtp-year-list">
            {EVENT_YEARS.map((yr) => (
              <button
                key={yr}
                type="button"
                className={`dp-year-cell ${yr === viewYear ? "dp-year-cell--active" : ""}`}
                onClick={() => {
                  setViewYear(yr);
                  setYearPickerOpen(false);
                }}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="dp-weekdays">
            {WEEKDAYS_PT.map((wd) => (
              <span key={wd} className="dp-weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="dp-days">
            {days.map((date, i) => {
              if (!date) return <span key={`e-${i}`} className="dp-day-empty" />;
              const isSelected = isSameDay(date, selectedDate);
              const isToday = isSameDay(date, today);
              const isDisabled = isDayDisabled(date);
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  className={[
                    "dp-day",
                    isSelected ? "dp-day--selected" : "",
                    isToday ? "dp-day--today" : "",
                    isDisabled ? "dp-day--disabled" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => !isDisabled && emitChange(date)}
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="dtp-time">
        <span className="dtp-time-label">
          <FaClock className="dtp-time-icon" />
          Horário
        </span>

        <div className="dtp-time-selects">
          <select
            aria-label="Hora"
            className="dtp-select"
            value={selectedHour}
            onChange={(e) => emitChange(selectedDate || todayStart, e.target.value, selectedMinute)}
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {h}h
              </option>
            ))}
          </select>

          <span className="dtp-colon">:</span>

          <select
            aria-label="Minuto"
            className="dtp-select"
            value={selectedMinute}
            onChange={(e) => emitChange(selectedDate || todayStart, selectedHour, e.target.value)}
          >
            {MINUTES.map((m) => (
              <option key={m} value={m}>
                {m}min
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="dp-shortcuts">
        <button
          type="button"
          className="dp-shortcut"
          onClick={() => emitChange(todayStart)}
          disabled={isDayDisabled(todayStart)}
        >
          Hoje
        </button>
        {value && (
          <button
            type="button"
            className="dp-shortcut dp-shortcut--clear"
            onClick={() => {
              onChange({ target: { name, value: "" } });
              setOpen(false);
            }}
          >
            Limpar
          </button>
        )}
        <button
          type="button"
          className="dp-shortcut dtp-shortcut--ok"
          onClick={() => setOpen(false)}
        >
          OK
        </button>
      </div>
    </div>
  );

  return (
    <div className="dp-root">
      <div
        ref={triggerRef}
        className={`dp-input ${open ? "dp-input--open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={`dp-input-value ${!value ? "dp-input-placeholder" : ""}`}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <FaCalendarDays className="dp-input-icon" />
      </div>

      {createPortal(panel, document.body)}
    </div>
  );
}