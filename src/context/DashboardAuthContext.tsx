'use client';

import React, { createContext, useContext } from 'react';

export interface DashboardAuthState {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
  };
  tenant: {
    id: string;
    businessName: string;
    businessType?: string;
    slug: string;
    phone: string;
    currency: string;
    country?: string;
    countryCode?: string;
    address?: string;
    defaultTaxName?: string;
    defaultTaxRate?: number;
    defaultTax2Name?: string;
    gstNumber?: string;
    showGstOnReceipt?: boolean;
    enableTaxOnCheckout?: boolean;
    defaultTaxType?: 'EXCLUDED' | 'INCLUDED';
    googleProfileUrl?: string;
    showGoogleReviewOnReceipt?: boolean;
    plan: string;
    status: string;
    daysRemaining: number;
    isExpired: boolean;
    isPro: boolean;
  } | null;
}

interface DashboardAuthContextValue {
  auth: DashboardAuthState | null;
  tenant: DashboardAuthState['tenant'];
  loading: boolean;
  refreshAuth: () => Promise<void>;
}

const DashboardAuthContext = createContext<DashboardAuthContextValue>({
  auth: null,
  tenant: null,
  loading: true,
  refreshAuth: async () => {},
});

export function DashboardAuthProvider({
  value,
  children,
}: {
  value: DashboardAuthContextValue;
  children: React.ReactNode;
}) {
  return (
    <DashboardAuthContext.Provider value={value}>
      {children}
    </DashboardAuthContext.Provider>
  );
}

export function useDashboardAuth() {
  return useContext(DashboardAuthContext);
}
