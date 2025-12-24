"use client";

import { createContext, useContext, useEffect, useState } from "react";

type ThemeMode = "light" | "dark" | "system";

interface ThemeContextType {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Initialize theme from localStorage or system preference
  useEffect(() => {
    setMounted(true);
    const savedTheme = localStorage.getItem("theme") as ThemeMode | null;
    const initialTheme = savedTheme || "system";
    setThemeModeState(initialTheme);

    // Detect system theme
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const systemIsDark = mediaQuery.matches;

    // Apply initial theme
    const root = document.documentElement;
    if (initialTheme === "system") {
      root.classList.toggle("dark", systemIsDark);
      setIsDark(systemIsDark);
    } else {
      root.classList.toggle("dark", initialTheme === "dark");
      setIsDark(initialTheme === "dark");
    }

    // Listen for system theme changes
    const handleChange = (e: MediaQueryListEvent) => {
      if (initialTheme === "system") {
        root.classList.toggle("dark", e.matches);
        setIsDark(e.matches);
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  // Update theme when themeMode changes
  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    if (themeMode === "system") {
      const systemIsDark = mediaQuery.matches;
      root.classList.toggle("dark", systemIsDark);
      setIsDark(systemIsDark);
    } else {
      root.classList.toggle("dark", themeMode === "dark");
      setIsDark(themeMode === "dark");
    }

    // Save to localStorage
    localStorage.setItem("theme", themeMode);
  }, [themeMode, mounted]);

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
  };

  return (
    <ThemeContext.Provider value={{ themeMode, setThemeMode, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
