"use client";

import { useEffect, useState } from "react";

interface TopLoadingBarProps {
  isLoading: boolean;
}

export function TopLoadingBar({ isLoading }: TopLoadingBarProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      // Complete the progress when loading finishes
      setProgress(100);
      const timer = setTimeout(() => {
        setProgress(0);
      }, 200);
      return () => clearTimeout(timer);
    }

    // Reset progress when loading starts
    setProgress(0);

    // Simulate progress from 0 to 90% while loading
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return 90; // Cap at 90% until loading completes
        // Increment by random amount for smooth animation
        return prev + Math.random() * 10;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [isLoading]);

  if (!isLoading && progress === 0) {
    return null;
  }

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] h-0.5 bg-transparent"
      style={{
        pointerEvents: "none",
      }}
    >
      <div
        className="h-full bg-[#00AA00] transition-all duration-300 ease-out"
        style={{
          width: `${progress}%`,
          boxShadow:
            "0 0 20px rgba(0, 170, 0, 0.8), 0 0 40px rgba(0, 170, 0, 0.5), 0 0 60px rgba(0, 170, 0, 0.3)",
          filter: "drop-shadow(0 0 8px rgba(0, 170, 0, 0.9))",
        }}
      />
    </div>
  );
}
