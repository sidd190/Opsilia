"use client";

import { useState, useEffect } from "react";

export function WeekCountdown() {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const endOfWeek = new Date(now);

      // Set to end of current Sunday (day 0)
      // If today is Sunday (0), use today. Otherwise, calculate days until next Sunday
      const daysUntilSunday = now.getDay() === 0 ? 0 : 7 - now.getDay();
      endOfWeek.setDate(now.getDate() + daysUntilSunday);
      endOfWeek.setHours(23, 59, 59, 999);

      const difference = endOfWeek.getTime() - now.getTime();

      if (difference > 0) {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
        );
        const minutes = Math.floor(
          (difference % (1000 * 60 * 60)) / (1000 * 60),
        );
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);

        return { days, hours, minutes, seconds };
      }

      return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    };

    // Initial calculation
    setTimeLeft(calculateTimeLeft());

    // Update every second
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!timeLeft) {
    return null;
  }

  return (
    <div className="flex items-center gap-3 mt-2">
      <div className="relative flex items-center -translate-y-0.5">
        <div className="w-2.5 h-2.5 bg-red-500 rounded-full animate-ping absolute"></div>
        <div className="w-2.5 h-2.5 bg-red-500 rounded-full relative"></div>
      </div>
      <div className="flex items-center gap-1.5 font-instrument-serif text-xl text-foreground border-b-2 border-dotted border-muted-foreground/40 pb-1">
        <span>{timeLeft.days}D</span>
        <span>:</span>
        <span>{String(timeLeft.hours).padStart(2, "0")}H</span>
        <span>:</span>
        <span>{String(timeLeft.minutes).padStart(2, "0")}M</span>
        <span>:</span>
        <span>{String(timeLeft.seconds).padStart(2, "0")}S</span>
      </div>
    </div>
  );
}
