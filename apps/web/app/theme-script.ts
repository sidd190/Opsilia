// This script runs before React hydrates to prevent theme flash
(function () {
  try {
    const theme = localStorage.getItem("theme");
    const root = document.documentElement;

    if (theme === "light") {
      root.classList.remove("dark");
    } else if (theme === "dark") {
      root.classList.add("dark");
    } else {
      // System preference
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (isDark) {
        root.classList.add("dark");
      } else {
        root.classList.remove("dark");
      }
    }
  } catch (e) {
    // Fallback to system preference if localStorage is unavailable
    try {
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (isDark) {
        document.documentElement.classList.add("dark");
      }
    } catch (e) {
      // Silent fallback - leave default theme
    }
  }
})();
