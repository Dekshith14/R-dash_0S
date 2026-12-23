import React, { createContext, useContext, useState } from "react";

export type ExperienceMode = "beginner" | "diy";

interface ModeContextValue {
  mode: ExperienceMode;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
}

const ModeContext = createContext<ModeContextValue | null>(null);
const MODE_KEY = "repairwise_mode";

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ExperienceMode>(() => {
    const saved = localStorage.getItem(MODE_KEY);
    return saved === "diy" ? "diy" : "beginner";
  });

  function setMode(next: ExperienceMode) {
    localStorage.setItem(MODE_KEY, next);
    setModeState(next);
  }

  function toggleMode() {
    setMode(mode === "beginner" ? "diy" : "beginner");
  }

  return (
    <ModeContext.Provider value={{ mode, setMode, toggleMode }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used inside ModeProvider");
  return ctx;
}
