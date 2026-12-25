import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaChevronDown } from 'react-icons/fa6';
import './PhoneInput.css';

export const COUNTRIES = [
  { code: 'BR', name: 'Brasil', dialCode: '+55', flag: '🇧🇷', placeholder: '(14) 99999-0000', maxDigits: 11 },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹', placeholder: '912 345 678', maxDigits: 9 },
  { code: 'US', name: 'Estados Unidos', dialCode: '+1', flag: '🇺🇸', placeholder: '(555) 123-4567', maxDigits: 10 },
  { code: 'AR', name: 'Argentina', dialCode: '+54', flag: '🇦🇷', placeholder: '(11) 1234-5678', maxDigits: 11 },
  { code: 'UY', name: 'Uruguai', dialCode: '+598', flag: '🇺🇾', placeholder: '99 123 456', maxDigits: 9 },
  { code: 'PY', name: 'Paraguai', dialCode: '+595', flag: '🇵🇾', placeholder: '981 123 456', maxDigits: 9 },
  { code: 'CL', name: 'Chile', dialCode: '+56', flag: '🇨🇱', placeholder: '9 1234 5678', maxDigits: 9 },
  { code: 'CO', name: 'Colômbia', dialCode: '+57', flag: '🇨🇴', placeholder: '300 123 4567', maxDigits: 10 },
  { code: 'MX', name: 'México', dialCode: '+52', flag: '🇲🇽', placeholder: '55 1234 5678', maxDigits: 10 },
  { code: 'ES', name: 'Espanha', dialCode: '+34', flag: '🇪🇸', placeholder: '612 345 678', maxDigits: 9 },
  { code: 'FR', name: 'França', dialCode: '+33', flag: '🇫🇷', placeholder: '6 12 34 56 78', maxDigits: 9 },
  { code: 'IT', name: 'Itália', dialCode: '+39', flag: '🇮🇹', placeholder: '312 345 6789', maxDigits: 10 },
  { code: 'DE', name: 'Alemanha', dialCode: '+49', flag: '🇩🇪', placeholder: '151 23456789', maxDigits: 11 },
  { code: 'GB', name: 'Reino Unido', dialCode: '+44', flag: '🇬🇧', placeholder: '7700 900077', maxDigits: 10 },
  { code: 'JP', name: 'Japão', dialCode: '+81', flag: '🇯🇵', placeholder: '90-1234-5678', maxDigits: 10 },
];

function onlyDigits(val) {
  return String(val ?? '').replace(/\D/g, '');
}

function parsePhoneValue(value) {
  const str = String(value ?? '').trim();
  if (!str) {
    return { country: COUNTRIES[0], nationalDigits: '' };
  }

  if (str.startsWith('+')) {
    const sorted = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
    for (const c of sorted) {
      if (str.startsWith(c.dialCode)) {
        const rest = onlyDigits(str.slice(c.dialCode.length));
        return { country: c, nationalDigits: rest.slice(0, c.maxDigits) };
      }
    }
  }

  const digits = onlyDigits(str);
  return { country: COUNTRIES[0], nationalDigits: digits.slice(0, COUNTRIES[0].maxDigits) };
}

function formatNational(digits, country) {
  const clean = onlyDigits(digits).slice(0, country.maxDigits);
  if (!clean) return '';

  if (country.code === 'BR') {
    if (clean.length <= 2) return `(${clean}`;
    if (clean.length <= 6) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    if (clean.length <= 10) return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  }

  if (country.code === 'US' || country.code === 'CA') {
    if (clean.length <= 3) return `(${clean}`;
    if (clean.length <= 6) return `(${clean.slice(0, 3)}) ${clean.slice(3)}`;
    return `(${clean.slice(0, 3)}) ${clean.slice(3, 6)}-${clean.slice(6)}`;
  }

  return clean.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
}

export default function PhoneInput({
  id,
  name,
  value = '',
  onChange,
  required = false,
  placeholder,
}) {
  const parsed = useMemo(() => parsePhoneValue(value), [value]);
  const [selectedCountry, setSelectedCountry] = useState(parsed.country);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (value && String(value).startsWith('+')) {
      setSelectedCountry(parsed.country);
    }
  }, [value, parsed.country]);

  useEffect(() => {
    if (!open) return undefined;
    function onOutsideClick(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
        setQuery('');
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filteredCountries = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.dialCode.includes(term) ||
        c.code.toLowerCase().includes(term),
    );
  }, [query]);

  const emitValue = (country, rawNationalDigits) => {
    const national = onlyDigits(rawNationalDigits).slice(0, country.maxDigits);
    const fullFormatted = national ? `${country.dialCode} ${formatNational(national, country)}` : '';
    onChange?.({
      target: {
        name,
        value: fullFormatted,
        type: 'tel',
      },
    });
  };

  const handleNumberChange = (e) => {
    const raw = e.target.value;
    // If user pastes a full international number starting with '+'
    if (raw.trim().startsWith('+')) {
      const next = parsePhoneValue(raw);
      setSelectedCountry(next.country);
      emitValue(next.country, next.nationalDigits);
      return;
    }

    let digits = onlyDigits(raw);
    const dialDigits = onlyDigits(selectedCountry.dialCode);
    // Avoid duplicating country code when user pastes e.g. 5514999990000 for BR
    if (digits.length > selectedCountry.maxDigits && digits.startsWith(dialDigits)) {
      digits = digits.slice(dialDigits.length);
    }

    emitValue(selectedCountry, digits);
  };

  const handleSelectCountry = (country) => {
    setSelectedCountry(country);
    setOpen(false);
    setQuery('');
    emitValue(country, parsed.nationalDigits);
  };

  const displayNational = formatNational(parsed.nationalDigits, selectedCountry);

  return (
    <div className="cv-phone-input" ref={wrapperRef}>
      <button
        type="button"
        className={`cv-phone-country-btn ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Selecionar código do país (${selectedCountry.name} ${selectedCountry.dialCode})`}
      >
        <span className="cv-phone-flag" aria-hidden="true">{selectedCountry.flag}</span>
        <span className="cv-phone-dial">{selectedCountry.dialCode}</span>
        <FaChevronDown className={`cv-phone-chevron ${open ? 'is-open' : ''}`} aria-hidden="true" />
      </button>

      <input
        id={id}
        type="tel"
        name={name}
        className="cv-phone-field"
        value={displayNational}
        onChange={handleNumberChange}
        placeholder={placeholder || selectedCountry.placeholder}
        inputMode="tel"
        autoComplete="tel-national"
        required={required}
      />

      {open && (
        <div className="cv-phone-dropdown" role="listbox" aria-label="Países e códigos DDI">
          <div className="cv-phone-search-wrap">
            <input
              type="text"
              className="cv-phone-search"
              placeholder="Buscar país ou DDI..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className="cv-phone-list">
            {filteredCountries.length === 0 ? (
              <div className="cv-phone-empty">Nenhum país encontrado</div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.code === selectedCountry.code;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`cv-phone-option ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectCountry(country)}
                  >
                    <span className="cv-phone-option-flag" aria-hidden="true">{country.flag}</span>
                    <span className="cv-phone-option-name">{country.name}</span>
                    <span className="cv-phone-option-dial">{country.dialCode}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
