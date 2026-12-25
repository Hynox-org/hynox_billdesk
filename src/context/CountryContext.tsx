'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  Country,
  COUNTRIES,
  DEFAULT_COUNTRY,
  detectBrowserCountry,
  getCountryByCode,
} from '@/lib/country';

interface CountryContextType {
  country: Country;
  setCountry: (country: Country) => void;
  setCountryByCode: (code: string) => void;
  countries: Country[];
}

const CountryContext = createContext<CountryContextType>({
  country: DEFAULT_COUNTRY,
  setCountry: () => {},
  setCountryByCode: () => {},
  countries: COUNTRIES,
});

export function CountryProvider({ children }: { children: React.ReactNode }) {
  const [country, setCountryState] = useState<Country>(DEFAULT_COUNTRY);

  useEffect(() => {
    const detected = detectBrowserCountry();
    setCountryState(detected);

    const handleStorage = (e: StorageEvent) => {
      if ((e.key === 'hynox_billing_country_code' || e.key === 'billdesk_country_code') && e.newValue) {
        setCountryState(getCountryByCode(e.newValue));
      }
    };

    const handleCustomChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
        setCountryState(getCountryByCode(customEvent.detail));
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('hynox_billing:country-change', handleCustomChange);
    window.addEventListener('billdesk:country-change', handleCustomChange);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('hynox_billing:country-change', handleCustomChange);
      window.removeEventListener('billdesk:country-change', handleCustomChange);
    };
  }, []);

  const setCountry = useCallback((newCountry: Country) => {
    setCountryState(newCountry);
    try {
      localStorage.setItem('hynox_billing_country_code', newCountry.code);
      window.dispatchEvent(
        new CustomEvent('hynox_billing:country-change', { detail: newCountry.code })
      );
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setCountryByCode = useCallback(
    (code: string) => {
      setCountry(getCountryByCode(code));
    },
    [setCountry]
  );

  const contextValue = useMemo(
    () => ({
      country,
      setCountry,
      setCountryByCode,
      countries: COUNTRIES,
    }),
    [country, setCountry, setCountryByCode]
  );

  return (
    <CountryContext.Provider value={contextValue}>
      {children}
    </CountryContext.Provider>
  );
}

export function useCountry() {
  return useContext(CountryContext);
}
