import React, { useMemo, useRef, useState, useEffect } from 'react';
import { ChevronDown, Search, Check, Plus } from 'lucide-react';
import { COUNTRIES } from '../constants/i18n';
import type { Language } from '../types';

interface CountrySelectProps {
  value: string; // ISO code or 'CUSTOM'
  customName?: string;
  onChange: (code: string, name: string) => void;
  lang: Language;
  searchPlaceholder: string;
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  value,
  customName,
  onChange,
  lang,
  searchPlaceholder,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchRef.current?.focus(), 20);
    }
  }, [open]);

  const selected = useMemo(() => {
    if (value === 'CUSTOM' && customName) return null;
    return COUNTRIES.find((c) => c.code === value) || COUNTRIES[0];
  }, [value, customName]);

  const trimmedQuery = query.trim();

  // Search works in English, Native language/script, AND Bengali
  const filtered = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.nameBn.toLowerCase().includes(q) ||
        (c.nativeName || '').toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [trimmedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return COUNTRIES.some(
      (c) =>
        c.name.toLowerCase() === q ||
        c.nameBn.toLowerCase() === q ||
        (c.nativeName || '').toLowerCase() === q
    );
  }, [trimmedQuery]);

  const handleUseCustom = () => {
    if (!trimmedQuery) return;
    onChange('CUSTOM', trimmedQuery);
    setOpen(false);
    setQuery('');
  };

  // Display ONLY international English name (+ native script inside dropdown), never forcing Bengali on foreign countries
  const displayTriggerText = selected
    ? `${selected.flag || '🌍'} ${selected.name}`
    : `🌍 ${customName || (lang === 'bn' ? 'Other' : 'Custom')}`;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`clay-field w-full min-h-[46px] px-3 py-2 text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-1.5 ${
          open ? 'border-[#6F58AC] ring-2 ring-[#7B63B8]/20' : ''
        }`}
      >
        <span className="truncate">{displayTriggerText}</span>
        <ChevronDown
          className={`w-4 h-4 opacity-70 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#7B63B8]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 sm:left-0 w-[min(300px,88vw)] sm:w-full min-w-[240px] mt-2 z-40 rounded-2xl bg-[#FFFFFF] border border-[#CBD6DF] shadow-[0_20px_42px_-10px_rgba(17,29,40,0.34)] overflow-hidden animate-modal-pop text-[#1B2936]">
          <div className="p-2.5 border-b border-[#E5ECF1] flex items-center gap-2 bg-[#F4F7FA]">
            <Search className="w-4 h-4 text-[#526576] shrink-0" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && trimmedQuery && filtered.length === 0) {
                  e.preventDefault();
                  handleUseCustom();
                }
              }}
              placeholder={searchPlaceholder}
              className="w-full text-xs sm:text-sm text-[#1B2936] placeholder:text-[#6B7C8B] focus:outline-none bg-transparent"
            />
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {trimmedQuery && !hasExactMatch && (
              <button
                type="button"
                onClick={handleUseCustom}
                className="w-full px-3.5 py-2.5 text-left text-xs sm:text-sm flex items-center gap-2 text-[#5B449C] font-semibold bg-[#F3EFFB] hover:bg-[#E7DFF7] border-b border-[#E5ECF1] transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {lang === 'bn'
                    ? `"${trimmedQuery}" যোগ করুন`
                    : `Use "${trimmedQuery}"`}
                </span>
              </button>
            )}

            {filtered.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#627585]">
                {lang === 'bn'
                  ? 'উপরের বাটনে ক্লিক করে নিজের দেশের নাম যোগ করুন'
                  : 'Tap above to add your custom country'}
              </div>
            ) : (
              filtered.map((country) => {
                const isSelected = selected?.code === country.code;
                const nativeText =
                  country.nativeName && country.nativeName !== country.name
                    ? country.nativeName
                    : '';
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => {
                      onChange(country.code, country.name);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-[#ECE6FA] text-[#5B449C] font-semibold'
                        : 'text-[#1B2936] hover:bg-[#F2F6F9]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0">{country.flag || '🌍'}</span>
                      <div className="min-w-0 flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-semibold leading-snug">
                          {country.name}
                        </span>
                        {nativeText && (
                          <span className="text-[11px] text-[#627585] truncate">
                            ({nativeText})
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-[#6F58AC]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
