import { ScheduleItem } from '../types';
import { getDayIndex, sortByTime } from './date';

export const normalizeScheduleDay = (day: number): number => {
  if (day === 7) return 0;
  if (day < 0) return 0;
  return day % 7;
};

export const getScheduleForDay = (schedule: ScheduleItem[], dayIndex: number): ScheduleItem[] => {
  const normalized = normalizeScheduleDay(dayIndex);
  return sortByTime(schedule.filter((item) => normalizeScheduleDay(item.day) === normalized));
};

export const getTodaysSchedule = (schedule: ScheduleItem[], now: Date = new Date()): ScheduleItem[] => {
  return getScheduleForDay(schedule, getDayIndex(now));
};

export const getNextClass = (schedule: ScheduleItem[], now: Date = new Date()): ScheduleItem | null => {
  const currentDay = getDayIndex(now);
  const currentHM = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

  let upcoming = schedule.filter((item) => normalizeScheduleDay(item.day) === currentDay && item.time >= currentHM);
  if (upcoming.length > 0) {
    const nextItem = sortByTime(upcoming)[0];
    return nextItem ? { ...nextItem, day: normalizeScheduleDay(nextItem.day) } : null;
  }

  for (let i = 1; i <= 7; i++) {
    const nextDay = (currentDay + i) % 7;
    upcoming = schedule.filter((item) => normalizeScheduleDay(item.day) === nextDay);
    if (upcoming.length > 0) {
      const nextItem = sortByTime(upcoming)[0];
      return nextItem ? { ...nextItem, day: normalizeScheduleDay(nextItem.day) } : null;
    }
  }

  return null;
};
