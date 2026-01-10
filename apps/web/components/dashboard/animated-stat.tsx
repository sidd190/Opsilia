"use client";

import { useEffect, useState } from "react";

interface AnimatedStatProps {
  value: number | string;
  className?: string;
  children?: React.ReactNode;
}

export function AnimatedStat({
  value,
  className = "",
  children,
}: AnimatedStatProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (value !== displayValue) {
      setIsUpdating(true);

      // Brief flash effect when value changes
      const timer = setTimeout(() => {
        setDisplayValue(value);
        setIsUpdating(false);
      }, 150);

      return () => clearTimeout(timer);
    }
  }, [value, displayValue]);

  return (
    <span
      className={`transition-all duration-150 ${
        isUpdating ? "text-green-400 scale-105" : ""
      } ${className}`}
    >
      {children || displayValue}
    </span>
  );
}
