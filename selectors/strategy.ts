import { AppData } from '../types';
import { startOfDay } from './date';
import { getActiveActionableTasks } from './tasks';

export interface StrategyCalendarCell {
  day: number;
  currentMonth: boolean;
  date: Date;
}

export interface UpcomingEvent {
  id: string;
  date: string;
  title: string;
  type: 'holiday' | 'objective' | 'deadline';
  category?: string;
}

export interface PendingTaskSummary {
  count: number;
  hasHighPriority: boolean;
}

const normalizeIsoDate = (input: string): string => input.split('T')[0];
const parseIsoDateLocal = (input: string): Date => new Date(`${normalizeIsoDate(input)}T00:00:00`);

export const getCalendarGrid = (date: Date): StrategyCalendarCell[] => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const daysInPrevMonth = new Date(year, month, 0).getDate();
  const prevMonthDays = Array.from({ length: firstDayOfMonth }, (_, i) => ({
    day: daysInPrevMonth - firstDayOfMonth + i + 1,
    currentMonth: false,
    date: new Date(year, month - 1, daysInPrevMonth - firstDayOfMonth + i + 1),
  }));

  const currentMonthDays = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    currentMonth: true,
    date: new Date(year, month, i + 1),
  }));

  const totalDisplayed = prevMonthDays.length + currentMonthDays.length;
  const nextMonthPadding = 42 - totalDisplayed;
  const nextMonthDays = Array.from({ length: nextMonthPadding }, (_, i) => ({
    day: i + 1,
    currentMonth: false,
    date: new Date(year, month + 1, i + 1),
  }));

  return [...prevMonthDays, ...currentMonthDays, ...nextMonthDays];
};

export const getPendingTaskSummaryByDate = (data: AppData): Record<string, PendingTaskSummary> => {
  const summary: Record<string, PendingTaskSummary> = {};

  getActiveActionableTasks(data).forEach((task) => {
    if (!task.dueDate) return;
    const isoDate = normalizeIsoDate(task.dueDate);

    if (!summary[isoDate]) {
      summary[isoDate] = { count: 0, hasHighPriority: false };
    }

    summary[isoDate].count += 1;
    if (task.priority === 'high') {
      summary[isoDate].hasHighPriority = true;
    }
  });

  return summary;
};

export const getUpcomingStrategyEvents = (
  data: AppData,
  now: Date = new Date(),
  limit: number = 7
): UpcomingEvent[] => {
  const list: UpcomingEvent[] = [];
  const checkDate = startOfDay(now);

  data.holidays.forEach((holiday) => {
    const holidayDate = startOfDay(parseIsoDateLocal(holiday.date));
    if (holidayDate >= checkDate) {
      list.push({
        id: holiday.id,
        date: holiday.date,
        title: holiday.name,
        type: 'holiday',
        category: holiday.type === 'national' ? 'National' : 'Cuti',
      });
    }
  });

  getActiveActionableTasks(data).forEach((task) => {
    if (!task.dueDate) return;

    const dueDate = startOfDay(parseIsoDateLocal(task.dueDate));
    if (dueDate < checkDate) return;

    const isoDate = normalizeIsoDate(task.dueDate);

    if (task.priority === 'high') {
      list.push({
        id: task.id,
        date: isoDate,
        title: task.title,
        type: 'objective',
        category: task.category,
      });
      return;
    }

    if (task.type === 'assignment') {
      list.push({
        id: task.id,
        date: isoDate,
        title: task.title,
        type: 'deadline',
        category: task.academic?.subject || 'Academic',
      });
    }
  });

  return list
    .sort((a, b) => {
      const aTime = parseIsoDateLocal(a.date).getTime();
      const bTime = parseIsoDateLocal(b.date).getTime();
      return aTime - bTime;
    })
    .slice(0, limit);
};
