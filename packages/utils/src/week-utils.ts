/**
 * Week calculation utilities using ISO 8601 standard
 * Shared between frontend and backend for consistency
 *
 * ISO 8601 Week Rules:
 * - Week 1 is the first week with a Thursday
 * - Weeks start on Monday
 * - Week numbers range from 1 to 52 (or 53 in some years)
 */

export interface WeekInfo {
  year: number;
  week: number;
}

/**
 * Get current week using ISO 8601 standard
 * @returns Object with year and week number
 */
export function getCurrentWeek(): WeekInfo {
  const now = new Date();
  return getWeekFromDate(now);
}

/**
 * Get week number from a specific date using ISO 8601 standard
 * @param date - Date to get week number for
 * @returns Object with year and week number
 */
export function getWeekFromDate(date: Date): WeekInfo {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = d.getUTCDay() || 7; // Monday = 1, Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // Thursday of current week
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );

  return {
    year: d.getUTCFullYear(),
    week: weekNumber,
  };
}

/**
 * Get week number from a date (just the number)
 * @param date - Date to get week number for
 * @returns Week number (1-53)
 */
export function getWeekNumber(date: Date): number {
  return getWeekFromDate(date).week;
}

/**
 * Check if a given week is the current week
 * @param year - Year to check
 * @param week - Week number to check
 * @returns True if the given week is the current week
 */
export function isCurrentWeek(year: number, week: number): boolean {
  const current = getCurrentWeek();
  return year === current.year && week === current.week;
}

/**
 * Check if a given week is in the future
 * @param year - Year to check
 * @param week - Week number to check
 * @returns True if the given week is in the future
 */
export function isFutureWeek(year: number, week: number): boolean {
  const current = getCurrentWeek();

  if (year > current.year) {
    return true;
  }

  if (year === current.year && week > current.week) {
    return true;
  }

  return false;
}

/**
 * Check if a given week is in the past
 * @param year - Year to check
 * @param week - Week number to check
 * @returns True if the given week is in the past
 */
export function isPastWeek(year: number, week: number): boolean {
  const current = getCurrentWeek();

  if (year < current.year) {
    return true;
  }

  if (year === current.year && week < current.week) {
    return true;
  }

  return false;
}

/**
 * Get the start date (Monday) of a given week
 * @param year - Year
 * @param week - Week number (ISO 8601)
 * @returns Date object representing Monday of that week
 */
export function getWeekStartDate(year: number, week: number): Date {
  const firstDayOfYear = new Date(year, 0, 1);
  const daysOffset = (week - 1) * 7;
  const weekStart = new Date(
    firstDayOfYear.getTime() + daysOffset * 24 * 60 * 60 * 1000,
  );

  // Adjust to Monday (start of week)
  const dayOfWeek = weekStart.getDay();
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // If Sunday, go back 6 days, else go to Monday
  weekStart.setDate(weekStart.getDate() + diff);

  return weekStart;
}

/**
 * Get the end date (Sunday) of a given week
 * @param year - Year
 * @param week - Week number (ISO 8601)
 * @returns Date object representing Sunday of that week at 23:59:59.999
 */
export function getWeekEndDate(year: number, week: number): Date {
  const weekStart = getWeekStartDate(year, week);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6); // Sunday
  weekEnd.setHours(23, 59, 59, 999); // End of Sunday
  return weekEnd;
}

/**
 * Calculate week date range as formatted string (Monday to Sunday)
 * @param year - Year
 * @param week - Week number (ISO 8601)
 * @returns Formatted date range string (e.g., "Jan 27 - Feb 2")
 */
export function getWeekDateRange(year: number, week: number): string {
  const weekStart = getWeekStartDate(year, week);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6); // Sunday

  const formatDate = (date: Date) => {
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    return `${months[date.getMonth()]} ${date.getDate()}`;
  };

  return `${formatDate(weekStart)} - ${formatDate(weekEnd)}`;
}

/**
 * Compare two weeks
 * @param year1 - First year
 * @param week1 - First week
 * @param year2 - Second year
 * @param week2 - Second week
 * @returns -1 if first is earlier, 0 if equal, 1 if first is later
 */
export function compareWeeks(
  year1: number,
  week1: number,
  year2: number,
  week2: number,
): -1 | 0 | 1 {
  if (year1 < year2) return -1;
  if (year1 > year2) return 1;
  if (week1 < week2) return -1;
  if (week1 > week2) return 1;
  return 0;
}

/**
 * Get the number of weeks between two dates
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Number of weeks between the dates
 */
export function getWeeksBetween(startDate: Date, endDate: Date): number {
  const start = getWeekFromDate(startDate);
  const end = getWeekFromDate(endDate);

  // Simple calculation: difference in years * 52 + difference in weeks
  const yearDiff = end.year - start.year;
  const weekDiff = end.week - start.week;

  return yearDiff * 52 + weekDiff;
}

/**
 * Week navigation item for UI components
 */
export interface WeekNavigationItem {
  id: number;
  label: string;
  isCurrent: boolean;
  isSelected: boolean;
  isFuture: boolean;
  year: number;
}

/**
 * Generate week navigation items for UI
 * Creates navigation items from last year's week 14 to current week + 6
 * @param selectedYear - Currently selected year
 * @param selectedWeek - Currently selected week
 * @returns Array of week navigation items
 */
export function generateWeekNavigation(
  selectedYear: number,
  selectedWeek: number,
): WeekNavigationItem[] {
  const { year: currentYear, week: currentWeek } = getCurrentWeek();
  const weeks: WeekNavigationItem[] = [];
  const lastYear = currentYear - 1;

  // Add last year's weeks from week 14 onwards
  for (let i = 14; i <= 52; i++) {
    weeks.push({
      id: i,
      label: `Week ${i}`,
      isCurrent: false,
      isSelected: i === selectedWeek && lastYear === selectedYear,
      isFuture: false,
      year: lastYear,
    });
  }

  // Add current year's weeks from week 1 to current week + 6
  const maxWeek = Math.min(currentWeek + 6, 52);
  for (let i = 1; i <= maxWeek; i++) {
    const future = i > currentWeek;
    weeks.push({
      id: i,
      label: `Week ${i}`,
      isCurrent: i === currentWeek,
      isSelected: i === selectedWeek && currentYear === selectedYear,
      isFuture: future,
      year: currentYear,
    });
  }

  return weeks;
}
