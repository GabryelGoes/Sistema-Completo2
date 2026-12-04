import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type TouchModuleChromeBackMode = 'close' | 'back';

export type TouchModuleChromeState = {
  /** `close` = X (sair do módulo); `back` = seta voltar (fechar tela cheia / modal). */
  backMode: TouchModuleChromeBackMode;
  onBack: () => void;
  backLabel: string;
  /** Conteúdo central da faixa (ex.: botão ⋯ da OS). */
  centerSlot?: React.ReactNode;
  /** Título opcional enquanto a tela cheia está aberta. */
  title?: string;
};

type TouchModuleChromeContextValue = {
  chrome: TouchModuleChromeState | null;
  setChrome: (next: TouchModuleChromeState | null) => void;
};

const TouchModuleChromeContext = createContext<TouchModuleChromeContextValue | null>(null);

export function TouchModuleChromeProvider({ children }: { children: React.ReactNode }) {
  const [chrome, setChromeState] = useState<TouchModuleChromeState | null>(null);
  const setChrome = useCallback((next: TouchModuleChromeState | null) => {
    setChromeState(next);
  }, []);
  const value = useMemo(() => ({ chrome, setChrome }), [chrome, setChrome]);
  return (
    <TouchModuleChromeContext.Provider value={value}>{children}</TouchModuleChromeContext.Provider>
  );
}

export function useTouchModuleChrome(): TouchModuleChromeContextValue {
  const ctx = useContext(TouchModuleChromeContext);
  if (!ctx) {
    return {
      chrome: null,
      setChrome: () => {},
    };
  }
  return ctx;
}

export function useOptionalTouchModuleChrome(): TouchModuleChromeContextValue | null {
  return useContext(TouchModuleChromeContext);
}
