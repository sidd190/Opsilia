"use client";

import { useMemo, useState } from "react";
import { InfoCircledIcon } from "@radix-ui/react-icons";

interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface ContributionHeatmapProps {
  data?: ContributionDay[];
  totalSubmissions?: number;
  maxStreak?: number;
  currentStreak?: number;
  years?: number[];
}

interface PeriodOption {
  label: string;
  value: string;
  startDate: Date;
  endDate: Date;
}

interface TooltipState {
  visible: boolean;
  x: number;
  y: number;
  content: string;
  alignLeft: boolean;
}

export function ContributionHeatmap({
  data = [],
  totalSubmissions = 0,
  maxStreak = 0,
  currentStreak = 0,
  years = [],
}: ContributionHeatmapProps) {
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    content: "",
    alignLeft: false,
  });
  const [selectedPeriod, setSelectedPeriod] = useState<string>("current");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showHeatmapTooltip, setShowHeatmapTooltip] = useState(false);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleMouseEnter = (
    day: ContributionDay,
    event: React.MouseEvent<HTMLDivElement>,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const viewportWidth = window.innerWidth;

    // Calculate if tooltip would go off-screen on the right
    const tooltipWidth = 200; // approximate width
    const wouldOverflow = rect.right + tooltipWidth + 20 > viewportWidth;

    const contributionText = day.count === 1 ? "contribution" : "contributions";
    setTooltip({
      visible: true,
      x: wouldOverflow ? rect.left : rect.left + rect.width / 2,
      y: wouldOverflow ? rect.top + rect.height / 2 : rect.top,
      content: `${day.count} ${contributionText} on ${formatDate(day.date)}`,
      alignLeft: wouldOverflow,
    });
  };

  const handleMouseLeave = () => {
    setTooltip({ ...tooltip, visible: false });
  };

  // Generate period options based on available years
  const periodOptions = useMemo((): PeriodOption[] => {
    const options: PeriodOption[] = [
      {
        label: "Current (Last 6 months)",
        value: "current",
        startDate: (() => {
          const date = new Date();
          date.setMonth(date.getMonth() - 6);
          return date;
        })(),
        endDate: new Date(),
      },
    ];

    // Generate 6-month periods for each year
    const sortedYears = [...years].sort((a, b) => b - a);

    for (const year of sortedYears) {
      // Jan - Jun
      options.push({
        label: `${year} (Jan - Jun)`,
        value: `${year}-h1`,
        startDate: new Date(year, 0, 1),
        endDate: new Date(year, 5, 30, 23, 59, 59),
      });

      // Jul - Dec
      options.push({
        label: `${year} (Jul - Dec)`,
        value: `${year}-h2`,
        startDate: new Date(year, 6, 1),
        endDate: new Date(year, 11, 31, 23, 59, 59),
      });
    }

    return options;
  }, [years]);

  // Get current selected period
  const currentPeriodOption = useMemo(() => {
    return (
      periodOptions.find((opt) => opt.value === selectedPeriod) ||
      periodOptions[0]
    );
  }, [selectedPeriod, periodOptions]);

  // Filter data based on selected period
  const contributionData = useMemo(() => {
    if (data.length === 0 || !currentPeriodOption) return [];

    // Filter data for selected period
    return data.filter((day) => {
      const dayDate = new Date(day.date);
      return (
        dayDate >= currentPeriodOption.startDate &&
        dayDate <= currentPeriodOption.endDate
      );
    });
  }, [data, currentPeriodOption]);

  // Calculate stats for the selected period
  const periodStats = useMemo(() => {
    const totalContributions = contributionData.reduce(
      (sum, day) => sum + day.count,
      0,
    );

    // Calculate streaks for this period
    const contributionDates = new Set(
      contributionData.filter((d) => d.count > 0).map((d) => d.date),
    );

    // Current streak (from end of period backwards)
    let currentStreak = 0;
    const periodEnd = currentPeriodOption?.endDate || new Date();
    let checkDate = new Date(periodEnd);

    while (checkDate >= (currentPeriodOption?.startDate || new Date())) {
      const dateStr = checkDate.toISOString().split("T")[0]!;
      if (contributionDates.has(dateStr)) {
        currentStreak++;
      } else if (currentStreak > 0) {
        break;
      }
      checkDate.setDate(checkDate.getDate() - 1);
    }

    // Longest streak in this period
    const sortedDates = Array.from(contributionDates)
      .filter((date) => {
        const d = new Date(date);
        return (
          d >= (currentPeriodOption?.startDate || new Date()) &&
          d <= (currentPeriodOption?.endDate || new Date())
        );
      })
      .sort();

    let longestStreak = 0;
    let tempStreak = 1;

    for (let i = 1; i < sortedDates.length; i++) {
      const prevDate = new Date(sortedDates[i - 1]!);
      const currDate = new Date(sortedDates[i]!);
      const dayDiff =
        (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);

      if (dayDiff === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return {
      totalContributions,
      currentStreak,
      longestStreak,
    };
  }, [contributionData, currentPeriodOption]);

  // Group by month
  const monthlyData = useMemo(() => {
    const months: { [key: string]: ContributionDay[] } = {};

    contributionData.forEach((day) => {
      const date = new Date(day.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

      if (!months[monthKey]) {
        months[monthKey] = [];
      }
      months[monthKey].push(day);
    });

    return Object.entries(months).map(([key, days]) => {
      const [year, month] = key.split("-");
      const monthName = new Date(
        parseInt(year!),
        parseInt(month!) - 1,
      ).toLocaleDateString("en-US", { month: "short" });

      // Organize days into weeks (7 rows)
      const weeks: (ContributionDay | null)[][] = [];
      const firstDay = new Date(days[0]!.date);
      const startDayOfWeek = firstDay.getDay();

      // Fill initial empty days
      let currentWeek: (ContributionDay | null)[] =
        Array(startDayOfWeek).fill(null);

      days.forEach((day) => {
        currentWeek.push(day);

        if (currentWeek.length === 7) {
          weeks.push(currentWeek);
          currentWeek = [];
        }
      });

      // Fill remaining empty days
      if (currentWeek.length > 0) {
        while (currentWeek.length < 7) {
          currentWeek.push(null);
        }
        weeks.push(currentWeek);
      }

      return { monthName, weeks };
    });
  }, [contributionData]);

  const getColorClass = (level: number) => {
    switch (level) {
      case 0:
        return "bg-[rgb(56,56,56)]";
      case 1:
        return "bg-[#00AA00]/30";
      case 2:
        return "bg-[#00AA00]/50";
      case 3:
        return "bg-[#00AA00]/70";
      case 4:
        return "bg-[#00AA00]";
      default:
        return "bg-[rgb(56,56,56)]";
    }
  };

  return (
    <div className="bg-[rgb(25,25,28)] border border-border rounded-md p-3 relative w-[551px] h-[190px] flex flex-col justify-center">
      {/* Info Button */}
      <div
        className="absolute top-2 right-2 text-muted-foreground/70 hover:text-foreground cursor-help transition-colors z-10"
        onMouseEnter={() => setShowHeatmapTooltip(true)}
        onMouseLeave={() => setShowHeatmapTooltip(false)}
      >
        <InfoCircledIcon className="w-4 h-4" />
      </div>

      {/* Heatmap Info Tooltip */}
      {showHeatmapTooltip && (
        <div className="absolute top-8 right-2 z-50 w-56 px-3 py-2 text-xs text-white bg-black rounded-md shadow-lg pointer-events-none">
          Visual calendar showing GitHub contribution activity over time. Each
          square represents a day, with darker shades indicating higher
          contribution counts. Hover over any day to see details.
        </div>
      )}

      {/* Tooltip */}
      {tooltip.visible && (
        <div
          className="fixed z-50 px-3 py-2 text-xs text-white bg-black rounded-md shadow-lg pointer-events-none whitespace-nowrap overflow-visible"
          style={{
            left: tooltip.alignLeft ? "auto" : `${tooltip.x}px`,
            right: tooltip.alignLeft
              ? `${window.innerWidth - tooltip.x + 10}px`
              : "auto",
            top: `${tooltip.y}px`,
            transform: tooltip.alignLeft
              ? "translateY(-50%)"
              : "translate(-50%, calc(-100% - 4px))",
          }}
        >
          {tooltip.content}
          {/* Arrow */}
          <div
            className="absolute w-2 h-2 bg-black rotate-45"
            style={{
              left: tooltip.alignLeft ? "auto" : "50%",
              right: tooltip.alignLeft ? "-4px" : "auto",
              top: tooltip.alignLeft ? "50%" : "auto",
              bottom: tooltip.alignLeft ? "auto" : "0",
              marginLeft: tooltip.alignLeft ? "0" : "-4px",
              marginTop: tooltip.alignLeft ? "-4px" : "0",
              marginBottom: tooltip.alignLeft ? "0" : "-4px",
            }}
          />
        </div>
      )}

      {/* Compact Stats Header */}
      <div className="flex items-center justify-between mb-1 pr-6">
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span
              className="text-muted-foreground text-xs font-semibold"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              Contributions
            </span>
            <div
              className="font-extrabold text-foreground text-xs"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              {periodStats.totalContributions}
            </div>
          </div>
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span
              className="text-muted-foreground text-xs font-semibold"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              Max Streak
            </span>
            <div
              className="font-extrabold text-foreground text-xs"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              {periodStats.longestStreak}
            </div>
          </div>
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span
              className="text-muted-foreground text-xs font-semibold"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              Current Streak
            </span>
            <div
              className="font-extrabold text-foreground text-xs"
              style={{ fontFamily: "Poppins, sans-serif" }}
            >
              {periodStats.currentStreak}
            </div>
          </div>
        </div>

        {/* Period Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded-md transition-colors whitespace-nowrap font-medium bg-[rgb(38,38,41)]"
            style={{ fontFamily: "Poppins, sans-serif" }}
          >
            <span>{currentPeriodOption?.label || "Current"}</span>
            <svg
              className={`w-3 h-3 transition-transform ${isDropdownOpen ? "rotate-180" : ""}`}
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
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-10"
                onClick={() => setIsDropdownOpen(false)}
              />

              {/* Menu */}
              <div className="absolute right-0 top-full mt-0 w-44 bg-[rgb(25,25,28)] border border-border rounded-md shadow-lg z-20 max-h-60 overflow-y-auto">
                {periodOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setSelectedPeriod(option.value);
                      setIsDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors font-medium ${
                      selectedPeriod === option.value
                        ? "bg-[#00AA00]/20 text-[#00AA00]"
                        : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                    }`}
                    style={{ fontFamily: "Poppins, sans-serif" }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Compact Monthly Heatmap */}
      <div className="overflow-x-auto flex-1 pb-0">
        <div className="flex gap-6 h-full items-center">
          {monthlyData.map((month, monthIndex) => (
            <div key={monthIndex} className="flex flex-col items-center">
              {/* Month label */}
              <div
                className="text-xs text-muted-foreground mb-1 font-normal"
                style={{ fontFamily: "Poppins, sans-serif" }}
              >
                {month.monthName}
              </div>

              {/* Grid for this month */}
              <div className="flex gap-[2px]">
                {month.weeks.map((week, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-[2px]">
                    {week.map((day, dayIndex) => (
                      <div
                        key={dayIndex}
                        className={`w-3 h-3 rounded-[2px] ${
                          day ? getColorClass(day.level) : "bg-transparent"
                        } ${day ? "cursor-pointer hover:ring-1 hover:ring-inset hover:ring-white/50 transition-shadow" : ""}`}
                        onMouseEnter={
                          day ? (e) => handleMouseEnter(day, e) : undefined
                        }
                        onMouseLeave={day ? handleMouseLeave : undefined}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
