"use client";

import { useTheme } from "@/contexts/theme-context";

export default function AppearanceSettingsPage() {
  const { themeMode, setThemeMode, isDark } = useTheme();

  return (
    <div className="space-y-6 w-full">
      <header className="pb-3 border-b border-gray-300 dark:border-gray-800">
        <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1">
          Theme preferences
        </h2>
        <p className="text-sm text-muted-foreground">
          Choose how Opsilia looks to you. Select a single theme, or sync with
          your system and automatically switch between day and night themes.
          Selections are applied immediately and saved automatically.
        </p>
      </header>

      {/* Theme Mode Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-foreground mb-1">
              Theme mode
            </h3>
            <p className="text-xs text-muted-foreground">
              Opsilia theme will match your system active settings
            </p>
          </div>
          <div className="relative">
            <select
              value={themeMode}
              onChange={(e) =>
                setThemeMode(e.target.value as "light" | "dark" | "system")
              }
              className="bg-background border border-border text-foreground rounded-md px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-transparent appearance-none cursor-pointer"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Sync with system</option>
            </select>
            <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
              <svg
                className="w-4 h-4 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Theme Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Light Theme Panel */}
        <button
          onClick={() => setThemeMode("light")}
          className={`space-y-4 border-2 rounded-lg p-6 text-left transition-all hover:border-gray-400 dark:hover:border-gray-600 ${
            themeMode === "light"
              ? "border-blue-500 bg-blue-500/10"
              : "border-gray-300 dark:border-gray-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
              />
            </svg>
            <h3 className="text-lg font-medium text-foreground">Light theme</h3>
            {(themeMode === "light" || (themeMode === "system" && !isDark)) && (
              <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded">
                Active
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            This theme will be active when your system is set to &apos;light
            mode&apos;.
          </p>

          {/* Preview */}
          <div className="border border-gray-700 rounded-lg overflow-hidden bg-white">
            <div className="h-40 bg-white p-4 relative">
              {/* Window controls */}
              <div className="absolute top-2 right-2 flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
              </div>
              {/* Content preview */}
              <div className="space-y-2 mt-6">
                <div className="h-2 bg-gray-200 rounded w-3/4"></div>
                <div className="h-2 bg-gray-200 rounded w-1/2"></div>
                <div className="h-2 bg-gray-200 rounded w-2/3"></div>
                <div className="h-6 bg-[#00AA00] rounded w-full mt-3"></div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div className="h-8 bg-gray-100 rounded"></div>
                  <div className="h-8 bg-gray-100 rounded"></div>
                  <div className="h-8 bg-gray-100 rounded"></div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">Light default</p>
        </button>

        {/* Dark Theme Panel */}
        <button
          onClick={() => setThemeMode("dark")}
          className={`space-y-4 border-2 rounded-lg p-6 text-left transition-all hover:border-gray-400 dark:hover:border-gray-600 ${
            themeMode === "dark"
              ? "border-blue-500 bg-blue-500/10"
              : "border-gray-300 dark:border-gray-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 text-foreground"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
              />
            </svg>
            <h3 className="text-lg font-medium text-foreground">Dark theme</h3>
            {(themeMode === "dark" || (themeMode === "system" && isDark)) && (
              <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded">
                Active
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            This theme will be active when your system is set to &apos;dark
            mode&apos;.
          </p>

          {/* Preview */}
          <div className="border border-gray-700 rounded-lg overflow-hidden bg-[#0d1117]">
            <div className="h-40 bg-[#0d1117] p-4 relative">
              {/* Window controls */}
              <div className="absolute top-2 right-2 flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
              </div>
              {/* Content preview */}
              <div className="space-y-2 mt-6">
                <div className="h-2 bg-[#21262d] rounded w-3/4"></div>
                <div className="h-2 bg-[#21262d] rounded w-1/2"></div>
                <div className="h-2 bg-[#21262d] rounded w-2/3"></div>
                <div className="h-6 bg-[#00AA00] rounded w-full mt-3"></div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div className="h-8 bg-[#161b22] rounded"></div>
                  <div className="h-8 bg-[#161b22] rounded"></div>
                  <div className="h-8 bg-[#161b22] rounded"></div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">Dark default</p>
        </button>
      </div>
    </div>
  );
}
