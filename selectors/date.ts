export const getIsoDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getTodayIsoDate = (): string => getIsoDate(new Date());

export const getDayIndex = (date: Date): number => date.getDay();

export const sortByTime = <T extends { time: string }>(items: T[]): T[] => {
  return [...items].sort((a, b) => a.time.localeCompare(b.time));
};

export const startOfDay = (date: Date): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};
