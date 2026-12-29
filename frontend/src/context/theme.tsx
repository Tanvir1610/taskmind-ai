import { createContext, type ReactNode, use, useEffect, useMemo, useState } from "react";
import { storage } from "@/lib/storage";
import type { Theme } from "@/lib/types";

export const THEMES: Theme[] = ["system", "light", "dark"];
const STORAGE_KEY = "taskmind.theme"; // also read by public/theme.js

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(
    () => THEMES.find((option) => option === storage.get(STORAGE_KEY)) ?? "system",
  );

  useEffect(() => {
    storage.set(STORAGE_KEY, theme);
    const osPrefersDark = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && osPrefersDark.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    osPrefersDark.addEventListener("change", apply);
    return () => osPrefersDark.removeEventListener("change", apply);
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme() {
  const value = use(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
