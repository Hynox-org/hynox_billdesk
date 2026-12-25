'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type SnackbarVariant = 'success' | 'error' | 'warning' | 'info';

export interface SnackbarItem {
  id: number;
  message: string;
  variant: SnackbarVariant;
  duration: number;
}

interface SnackbarContextType {
  showSnackbar: (message: string, variant?: SnackbarVariant, duration?: number) => void;
  showSuccess: (message: string, duration?: number) => void;
  showError: (message: string, duration?: number) => void;
  showWarning: (message: string, duration?: number) => void;
  showInfo: (message: string, duration?: number) => void;
  dismissSnackbar: (id: number) => void;
}

const DEFAULT_DURATION: Record<SnackbarVariant, number> = {
  success: 4000,
  info: 4500,
  warning: 5000,
  error: 5500,
};

const MAX_VISIBLE = 4;

const SnackbarContext = createContext<SnackbarContextType>({
  showSnackbar: () => {},
  showSuccess: () => {},
  showError: () => {},
  showWarning: () => {},
  showInfo: () => {},
  dismissSnackbar: () => {},
});

function SnackbarIcon({ variant }: { variant: SnackbarVariant }) {
  switch (variant) {
    case 'success':
      return <CheckCircle2 size={18} className="snackbar-icon" />;
    case 'error':
      return <AlertCircle size={18} className="snackbar-icon" />;
    case 'warning':
      return <AlertTriangle size={18} className="snackbar-icon" />;
    default:
      return <Info size={18} className="snackbar-icon" />;
  }
}

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<SnackbarItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismissSnackbar = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showSnackbar = useCallback(
    (message: string, variant: SnackbarVariant = 'info', duration?: number) => {
      const cleanMessage = message?.trim();
      if (!cleanMessage) return;

      const resolvedDuration = duration ?? DEFAULT_DURATION[variant];
      const id = nextIdRef.current++;

      setItems((prev) => {
        // Avoid stacking duplicate identical active messages
        const deduped = prev.filter(
          (item) => !(item.message === cleanMessage && item.variant === variant)
        );
        const next = [...deduped, { id, message: cleanMessage, variant, duration: resolvedDuration }];
        return next.length > MAX_VISIBLE ? next.slice(next.length - MAX_VISIBLE) : next;
      });

      const timer = setTimeout(() => {
        dismissSnackbar(id);
      }, resolvedDuration);
      timersRef.current.set(id, timer);
    },
    [dismissSnackbar]
  );

  const showSuccess = useCallback(
    (message: string, duration?: number) => showSnackbar(message, 'success', duration),
    [showSnackbar]
  );
  const showError = useCallback(
    (message: string, duration?: number) => showSnackbar(message, 'error', duration),
    [showSnackbar]
  );
  const showWarning = useCallback(
    (message: string, duration?: number) => showSnackbar(message, 'warning', duration),
    [showSnackbar]
  );
  const showInfo = useCallback(
    (message: string, duration?: number) => showSnackbar(message, 'info', duration),
    [showSnackbar]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showSnackbar, showSuccess, showError, showWarning, showInfo, dismissSnackbar }),
    [showSnackbar, showSuccess, showError, showWarning, showInfo, dismissSnackbar]
  );

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      {items.length > 0 && (
        <div className="snackbar-viewport" role="region" aria-label="Notifications">
          {items.map((item) => (
            <div
              key={item.id}
              className={`snackbar-item snackbar-${item.variant}`}
              role={item.variant === 'error' || item.variant === 'warning' ? 'alert' : 'status'}
              aria-live={item.variant === 'error' || item.variant === 'warning' ? 'assertive' : 'polite'}
            >
              <span className="snackbar-icon-wrap">
                <SnackbarIcon variant={item.variant} />
              </span>
              <span className="snackbar-message">{item.message}</span>
              <button
                type="button"
                className="snackbar-close"
                onClick={() => dismissSnackbar(item.id)}
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  return useContext(SnackbarContext);
}
