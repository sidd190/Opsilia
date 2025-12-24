// This script runs before React hydrates to prevent theme flash
(function () {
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
})();
