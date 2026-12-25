'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Globe, ChevronDown, Check, Search, X } from 'lucide-react';
import { Country } from '@/lib/country';
import { useCountry } from '@/context/CountryContext';

export interface CountryDropdownProps {
  /** Optional controlled country (defaults to CountryContext value). */
  value?: Country;
  /** Optional change handler (defaults to CountryContext setCountry). */
  onChange?: (country: Country) => void;
  /** Stretch trigger button to full width (ideal for forms like Register/Settings). */
  fullWidth?: boolean;
  /** Show compact prefix mode (code + dial code only, ideal for POS phone prefix). */
  compact?: boolean;
  /** Show currency symbol badge in trigger/options. */
  showCurrency?: boolean;
  /** Horizontal alignment of the dropdown menu. */
  align?: 'left' | 'right';
  /** Optional badge text in dropdown header (e.g. "Auto-Detected" or "Store Region"). */
  headerBadge?: string;
}

export default function CountryDropdown({
  value,
  onChange,
  fullWidth = false,
  compact = false,
  showCurrency = true,
  align = 'right',
  headerBadge,
}: CountryDropdownProps = {}) {
  const ctx = useCountry();
  const country = value ?? ctx.country;
  const handleSelect = onChange ?? ctx.setCountry;
  const countries = ctx.countries;

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) return countries;
    const q = searchQuery.toLowerCase().trim();
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.currency.toLowerCase().includes(q) ||
        c.currencyCode.toLowerCase().includes(q)
    );
  }, [countries, searchQuery]);

  const isControlled = Boolean(value || onChange);
  const badgeText = headerBadge ?? (isControlled ? 'Region & Currency' : 'Auto-Detected');

  return (
    <div
      ref={dropdownRef}
      style={{
        position: 'relative',
        display: fullWidth ? 'block' : 'inline-block',
        width: fullWidth ? '100%' : undefined,
        height: compact ? '100%' : undefined,
      }}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={
          compact
            ? 'phone-fixed-prefix country-dropdown-trigger-compact'
            : 'btn btn-secondary btn-sm country-dropdown-trigger'
        }
        style={
          compact
            ? {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                border: 'none',
                borderRight: '1px solid var(--border-subtle)',
                cursor: 'pointer',
                background: 'var(--bg-card-hover)',
                color: 'var(--text-main)',
                padding: '0 10px',
                height: '100%',
                minHeight: '42px',
                fontFamily: 'inherit',
                fontSize: '0.84rem',
                fontWeight: 600,
                borderTopLeftRadius: 'inherit',
                borderBottomLeftRadius: 'inherit',
                whiteSpace: 'nowrap',
              }
            : {
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: fullWidth ? 'space-between' : 'center',
                width: fullWidth ? '100%' : undefined,
                gap: '8px',
                padding: fullWidth ? '9px 12px' : '7px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-medium)',
                background: 'var(--bg-card)',
                color: 'var(--text-main)',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                fontSize: '0.85rem',
                minHeight: fullWidth ? '42px' : undefined,
              }
        }
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={`${country.name} (${country.dialCode}) · ${country.currencyCode}`}
      >
        {compact ? (
          <>
            <span className="phone-fixed-prefix-code">{country.code}</span>
            <span>{country.dialCode}</span>
            <ChevronDown
              size={12}
              style={{
                color: 'var(--text-muted)',
                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease',
              }}
            />
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--whatsapp)',
                  flexShrink: 0,
                }}
              >
                <Globe size={15} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <span
                  style={{
                    padding: '2px 5px',
                    borderRadius: '4px',
                    background: 'var(--color-light-green)',
                    color: 'var(--primary)',
                    fontWeight: 800,
                    fontSize: '0.72rem',
                    letterSpacing: '0.04em',
                    flexShrink: 0,
                  }}
                >
                  {country.code}
                </span>
                <span
                  className={fullWidth ? undefined : 'country-dropdown-name'}
                  style={{
                    fontSize: '0.84rem',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    maxWidth: fullWidth ? 'none' : '110px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {country.name}
                </span>
                <span
                  className={fullWidth ? undefined : 'country-dropdown-dial'}
                  style={{
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)',
                    flexShrink: 0,
                  }}
                >
                  ({country.dialCode})
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              {showCurrency && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'var(--bg-card-hover)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {country.currency} {country.currencyCode}
                </span>
              )}
              <ChevronDown
                size={14}
                style={{
                  color: 'var(--text-muted)',
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </div>
          </>
        )}
      </button>

      {isOpen && (
        <div
          className="country-dropdown-menu"
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            ...(align === 'left' || fullWidth || compact ? { left: 0 } : { right: 0 }),
            width: fullWidth ? '100%' : '300px',
            minWidth: '260px',
            maxWidth: 'min(340px, 90vw)',
            maxHeight: '380px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-medium)',
            borderRadius: '12px',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.22)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            backdropFilter: 'blur(20px)',
            animation: 'fadeIn 0.15s ease-out',
          }}
        >
          <div
            style={{
              padding: '10px 12px',
              borderBottom: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-card-hover)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
                gap: '8px',
              }}
            >
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Select Country / Currency
              </div>
              <span
                style={{
                  fontSize: '0.68rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: 'var(--color-light-green)',
                  color: 'var(--primary)',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {badgeText}
              </span>
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                ref={searchInputRef}
                type="text"
                className="form-input"
                style={{
                  width: '100%',
                  padding: '6px 28px 6px 30px',
                  fontSize: '0.8rem',
                  borderRadius: '6px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-subtle)',
                }}
                placeholder="Search country, dial code, currency..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0,
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div
            style={{
              overflowY: 'auto',
              flex: 1,
              padding: '6px',
              maxHeight: '260px',
            }}
          >
            {filteredCountries.length === 0 ? (
              <div
                style={{
                  padding: '16px',
                  textAlign: 'center',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                }}
              >
                No countries found for &quot;{searchQuery}&quot;
              </div>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = c.code === country.code;
                return (
                  <button
                    key={c.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      handleSelect(c);
                      setIsOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: isSelected ? 'var(--color-light-green)' : 'transparent',
                      color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      gap: '8px',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span
                        style={{
                          width: '28px',
                          height: '20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: '4px',
                          background: isSelected ? 'var(--whatsapp)' : 'var(--bg-card-hover)',
                          color: isSelected ? 'var(--bg-card)' : 'var(--text-secondary)',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          letterSpacing: '0.02em',
                          flexShrink: 0,
                        }}
                      >
                        {c.code}
                      </span>
                      <span
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: isSelected ? 700 : 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {c.name}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      {showCurrency && (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            color: isSelected ? 'var(--primary)' : 'var(--text-secondary)',
                          }}
                        >
                          {c.currency}
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          color: isSelected ? 'var(--whatsapp)' : 'var(--text-muted)',
                        }}
                      >
                        {c.dialCode}
                      </span>
                      {isSelected && <Check size={14} style={{ color: 'var(--whatsapp)' }} />}
                    </div>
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
