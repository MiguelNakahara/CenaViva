import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FaCalendarDays, FaChevronLeft, FaChevronRight } from 'react-icons/fa6';
import './DatePicker.css';

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEKDAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function parseLocalDate(str) {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toISOLocal(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplay(str) {
  if (!str) return '';
  const [y, m, d] = str.split('-');
  return `${d}/${m}/${y}`;
}

function isSameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth()    === b.getMonth()    &&
    a.getDate()     === b.getDate()
  );
}

export default function DatePicker({
  name,
  value,
  onChange,
  required,
  maxDate,
  minDate,
  disabledHint,
  placeholder = 'DD/MM/AAAA',
}) {
  const [open, setOpen]               = useState(false);
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [typedValue, setTypedValue]   = useState(() => formatDisplay(value));
  const [viewYear, setViewYear]       = useState(() => {
    const d = parseLocalDate(value) || parseLocalDate(maxDate);
    return d ? d.getFullYear() : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth]     = useState(() => {
    const d = parseLocalDate(value) || parseLocalDate(maxDate);
    return d ? d.getMonth() : new Date().getMonth();
  });

  // Posição calculada do painel no body via getBoundingClientRect
  const [panelStyle, setPanelStyle]   = useState({ position: 'fixed', zIndex: 99999 });

  const triggerRef = useRef(null); // div do input trigger
  const panelRef   = useRef(null); // div do painel (no portal)
  const yearListRef = useRef(null); // lista scrollável de anos

  const selectedDate = parseLocalDate(value);
  const today        = new Date();
  const maxD         = parseLocalDate(maxDate);
  const minD         = parseLocalDate(minDate);

  // Calcula e atualiza a posição do painel com base no trigger
  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const PANEL_HEIGHT = 380; // altura aproximada do painel
    const spaceBelow   = window.innerHeight - rect.bottom;
    const openUpward   = spaceBelow < PANEL_HEIGHT && rect.top > PANEL_HEIGHT;

    setPanelStyle({
      position : 'fixed',
      left     : rect.left,
      width    : Math.max(rect.width, 300),
      zIndex   : 99999,
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 8 }
        : { top: rect.bottom + 8 }),
    });
  };

  // Recalcula ao abrir e ao scroll/resize (o formulário pode fazer scroll)
  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open]);

  // Fecha ao clicar fora — precisa checar tanto o trigger quanto o portal
  useEffect(() => {
    const handler = (e) => {
      const clickedTrigger = triggerRef.current?.contains(e.target);
      const clickedPanel   = panelRef.current?.contains(e.target);
      if (!clickedTrigger && !clickedPanel) {
        setOpen(false);
        setYearPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fecha com Esc
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') { setOpen(false); setYearPickerOpen(false); }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Sincroniza view ao mudar value externamente
  useEffect(() => {
    setTypedValue(formatDisplay(value));
    const d = parseLocalDate(value);
    if (d) { setViewYear(d.getFullYear()); setViewMonth(d.getMonth()); }
  }, [value]);

  const handleTypedChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    let masked = digits;
    if (digits.length > 4) {
      masked = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
      masked = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    setTypedValue(masked);

    if (digits.length === 8) {
      const dd = Number(digits.slice(0, 2));
      const mm = Number(digits.slice(2, 4));
      const yyyy = Number(digits.slice(4, 8));
      const candidate = new Date(yyyy, mm - 1, dd);
      const isValidDate =
        candidate.getFullYear() === yyyy &&
        candidate.getMonth() === mm - 1 &&
        candidate.getDate() === dd;
      if (isValidDate) {
        onChange({ target: { name, value: toISOLocal(candidate) } });
        setViewYear(yyyy);
        setViewMonth(mm - 1);
      }
    } else if (digits.length === 0) {
      onChange({ target: { name, value: '' } });
    }
  };

  const emitChange = (date) => {
    onChange({ target: { name, value: toISOLocal(date) } });
    setOpen(false);
    setYearPickerOpen(false);
  };

  const isDayDisabled = (date) => {
    if (maxD && date > maxD) return true;
    if (minD && date < minD) return true;
    return false;
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const buildDays = () => {
    const firstDay    = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const days        = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(new Date(viewYear, viewMonth, d));
    return days;
  };

  // Lista completa de anos — do ano máximo permitido (ou atual) até 1920, em ordem decrescente
  const topYear = maxD ? Math.min(new Date().getFullYear(), maxD.getFullYear()) : new Date().getFullYear();
  const ALL_YEARS = Array.from(
    { length: Math.max(1, topYear - 1919) },
    (_, i) => topYear - i
  );

  // Ao abrir o year picker, rola a lista para deixar o ano selecionado visível
  // e centralizado — o usuário vê imediatamente onde está e pode ir para qualquer
  // direção sem precisar paginar.
  useEffect(() => {
    if (!yearPickerOpen || !yearListRef.current) return;
    const activeItem = yearListRef.current.querySelector('.dp-year-cell--active');
    if (activeItem) {
      activeItem.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [yearPickerOpen]);

  const days = buildDays();

  // Conteúdo do painel — renderizado via portal no body
  const panel = (
    <div
      ref={panelRef}
      className={`dp-panel ${open ? 'dp-panel--open' : ''}`}
      style={panelStyle}
      role="dialog"
      aria-label="Calendário"
    >
      {/* NAVEGAÇÃO */}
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
          <FaChevronRight className={`dp-nav-label-caret ${yearPickerOpen ? 'dp-nav-label-caret--open' : ''}`} />
        </button>
        <button type="button" className="dp-nav-arrow" onClick={nextMonth} aria-label="Próximo mês">
          <FaChevronRight />
        </button>
      </div>

      {/* SELETOR DE ANO — lista scrollável, auto-centraliza no ano atual */}
      {yearPickerOpen ? (
        <div className="dp-year-list-wrap">
          <div className="dp-year-list-hint">Selecione o ano</div>
          <div ref={yearListRef} className="dp-year-list">
            {ALL_YEARS.map((yr) => {
              // Insere um separador visual a cada início de década (ex: 2020, 2010...)
              const isDecadeStart = yr % 10 === 0;
              return (
                <React.Fragment key={yr}>
                  {isDecadeStart && (
                    <div className="dp-year-decade-label">{yr}s</div>
                  )}
                  <button
                    type="button"
                    className={`dp-year-cell ${yr === viewYear ? 'dp-year-cell--active' : ''}`}
                    onClick={() => { setViewYear(yr); setYearPickerOpen(false); }}
                  >
                    {yr}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="dp-weekdays">
            {WEEKDAYS_PT.map((wd) => <span key={wd} className="dp-weekday">{wd}</span>)}
          </div>
          <div className="dp-days">
            {days.map((date, i) => {
              if (!date) return <span key={`e-${i}`} className="dp-day-empty" />;
              const isSelected = isSameDay(date, selectedDate);
              const isToday    = isSameDay(date, today);
              const isDisabled = isDayDisabled(date);
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  className={[
                    'dp-day',
                    isSelected ? 'dp-day--selected' : '',
                    isToday    ? 'dp-day--today'    : '',
                    isDisabled ? 'dp-day--disabled' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => !isDisabled && emitChange(date)}
                  disabled={isDisabled}
                  aria-label={date.toLocaleDateString('pt-BR')}
                  aria-pressed={isSelected}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* AVISO DE RESTRIÇÃO DE DATA */}
      {disabledHint && (
        <div className="dp-disabled-hint" role="note">
          {disabledHint}
        </div>
      )}

      {/* ATALHOS */}
      <div className="dp-shortcuts">
        <button
          type="button"
          className="dp-shortcut"
          onClick={() => emitChange(today)}
          disabled={isDayDisabled(today)}
        >
          Hoje
        </button>
        {value && (
          <button
            type="button"
            className="dp-shortcut dp-shortcut--clear"
            onClick={() => { onChange({ target: { name, value: '' } }); setOpen(false); }}
          >
            Limpar
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="dp-root">
      {/* INPUT DIGITÁVEL + GATILHO DO CALENDÁRIO */}
      <div
        ref={triggerRef}
        className={`dp-input ${open ? 'dp-input--open' : ''}`}
      >
        <input
          type="text"
          name={`${name}_display`}
          className="dp-input-value"
          value={typedValue}
          onChange={handleTypedChange}
          placeholder={placeholder}
          inputMode="numeric"
          maxLength={10}
          aria-label="Data no formato DD/MM/AAAA"
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            width: '100%',
            padding: 0,
            margin: 0,
            boxShadow: 'none',
            font: 'inherit',
            color: 'inherit',
          }}
          required={required && !value}
        />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label="Abrir calendário"
          style={{
            border: 'none',
            background: 'transparent',
            padding: 0,
            display: 'inline-flex',
            alignItems: 'center',
            cursor: 'pointer',
          }}
        >
          <FaCalendarDays className="dp-input-icon" />
        </button>
      </div>

      {/* PAINEL RENDERIZADO NO BODY VIA PORTAL — escapa de qualquer overflow:hidden */}
      {createPortal(panel, document.body)}
    </div>
  );
}
