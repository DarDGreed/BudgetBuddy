import { 
  addMonths, 
  subMonths, 
  setDate, 
  startOfMonth, 
  endOfMonth, 
  addDays, 
  differenceInCalendarDays,
  startOfDay,
  endOfDay,
  subDays,
  isBefore,
  isAfter,
  isSameDay,
  format
} from 'date-fns';
import { UserProfile, PaySchedule } from '../types';

export interface DatePeriod {
  start: Date;
  end: Date;
  label: string;
  id: string; // Stable key for persistence
}

export function getCurrentPeriod(profile: UserProfile | null, referenceDate: Date = new Date()): DatePeriod {
  const date = startOfDay(referenceDate);
  
  // Default to monthly if not set
  const schedule = profile?.paySchedule || 'Monthly';
  const payDays = profile?.payDays || [1];

  if (schedule === 'Monthly') {
    const start = startOfMonth(date);
    const end = endOfMonth(date);
    const id = format(start, 'yyyy-MM');
    return { start, end, label: `Month of ${date.toLocaleString('default', { month: 'long', year: 'numeric' })}`, id };
  }

  if (schedule === 'Semi-monthly') {
    const sortedDays = [...payDays].sort((a, b) => a - b);
    if (sortedDays.length < 2) return getCurrentPeriod(null, date);

    const d1 = sortedDays[0];
    const d2 = sortedDays[1];
    const currentDay = date.getDate();

    if (currentDay < d1) {
      const start = setDate(subMonths(date, 1), d2);
      const end = endOfDay(subDays(setDate(date, d1), 1));
      const id = `${format(start, 'yyyy-MM')}-P2`;
      return { start, end, label: `${format(start, 'MMM dd')} - ${format(end, 'MMM dd, yyyy')}`, id };
    } else if (currentDay < d2) {
      const start = setDate(date, d1);
      const end = endOfDay(subDays(setDate(date, d2), 1));
      const id = `${format(start, 'yyyy-MM')}-P1`;
      return { start, end, label: `${format(start, 'MMM dd')} - ${format(end, 'MMM dd, yyyy')}`, id };
    } else {
      const start = setDate(date, d2);
      const end = endOfDay(subDays(setDate(addMonths(date, 1), d1), 1));
      const id = `${format(start, 'yyyy-MM')}-P2`;
       return { start, end, label: `${format(start, 'MMM dd')} - ${format(end, 'MMM dd, yyyy')}`, id };
    }
  }

  if (schedule === 'Bi-weekly' || schedule === 'Weekly') {
    // Saved start dates can carry a time of day, so only their calendar date is used.
    const anchor = startOfDay(profile?.biWeeklyStart ? (profile.biWeeklyStart.toDate ? profile.biWeeklyStart.toDate() : new Date(profile.biWeeklyStart)) : startOfMonth(date));
    const cycleDays = schedule === 'Bi-weekly' ? 14 : 7;
    
    // Find the start of the current cycle
    const diff = differenceInCalendarDays(date, anchor);
    const cyclesSinceAnchor = Math.floor(diff / cycleDays);
    const start = addDays(anchor, cyclesSinceAnchor * cycleDays);
    const end = endOfDay(addDays(start, cycleDays - 1));
    const id = `${format(anchor, 'yyyy-MM-dd')}-${cyclesSinceAnchor}`;
    
    return { start, end, label: `${format(start, 'MMM dd')} - ${format(end, 'MMM dd, yyyy')}`, id };
  }

  const start = startOfMonth(date);
  return { start, end: endOfMonth(date), label: 'Monthly', id: format(start, 'yyyy-MM') };
}

export function getRecentPeriods(profile: UserProfile | null, pastCount: number = 6, futureCount: number = 6): DatePeriod[] {
  const periods: DatePeriod[] = [];
  const now = new Date();
  
  // Start from pastCount periods ago
  // This is a bit tricky depending on the schedule, but we can approximate by moving back in time
  let currentRef = now;
  
  // Find current period end
  const currentPeriod = getCurrentPeriod(profile, now);
  
  // Go back pastCount periods
  currentRef = currentPeriod.start;
  for (let i = 0; i < pastCount; i++) {
    currentRef = subDays(currentRef, 1);
    const p = getCurrentPeriod(profile, currentRef);
    currentRef = p.start;
  }
  
  // Now we are at the start of the oldest period we want to show
  // Generate periods from here
  for (let i = 0; i < pastCount + 1 + futureCount; i++) {
    const p = getCurrentPeriod(profile, currentRef);
    periods.push(p);
    currentRef = addDays(p.end, 1);
  }
  
  return periods;
}
