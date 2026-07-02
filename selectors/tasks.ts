import { AppData, UnifiedTask } from '../types';
import { getDayIndex, getIsoDate, startOfDay } from './date';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const PRIORITY_WEIGHT: Record<UnifiedTask['priority'], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const parseDayString = (value: string): Date => {
  if (value.includes('T')) return new Date(value);
  return new Date(`${value}T00:00:00`);
};

export const TASK_CATEGORY_ORDER: UnifiedTask['category'][] = [
  'academic',
  'business',
  'personal',
  'health',
  'financial',
  'spiritual',
];

export const TASK_CATEGORY_LABELS: Record<UnifiedTask['category'], string> = {
  academic: 'Academic',
  business: 'Business',
  personal: 'Personal',
  health: 'Health',
  financial: 'Financial',
  spiritual: 'Spiritual',
};

export const TASK_CATEGORY_OPTIONS: Array<{ value: UnifiedTask['category']; label: string }> =
  TASK_CATEGORY_ORDER.map((value) => ({
    value,
    label: TASK_CATEGORY_LABELS[value],
  }));

export const normalizeTaskCategory = (value?: string | null): UnifiedTask['category'] => {
  const normalized = (value || '').trim().toLowerCase() as UnifiedTask['category'];
  return TASK_CATEGORY_ORDER.includes(normalized) ? normalized : 'personal';
};

export const getTaskCategoryLabel = (value?: string | null): string => {
  const normalized = (value || '').trim().toLowerCase() as UnifiedTask['category'];
  if (TASK_CATEGORY_ORDER.includes(normalized)) {
    return TASK_CATEGORY_LABELS[normalized];
  }

  if (!value) return 'General';
  return value
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
};

export interface CategoryDistributionItem {
  name: UnifiedTask['category'];
  count: number;
  percentage: number;
}

export interface DashboardPendingItem extends UnifiedTask {
  source: 'task' | 'routine';
  scheduledToday?: boolean;
}

export const isActionableTask = (task: UnifiedTask): boolean => {
  return task.type === 'one-time' || task.type === 'assignment';
};

export const isRoutineTask = (task: UnifiedTask): boolean => task.type === 'routine';

export const isRoutineScheduledOnDate = (task: UnifiedTask, date: Date): boolean => {
  if (!isRoutineTask(task)) return false;

  if (task.recurrence?.type === 'daily') return true;
  if (task.recurrence?.days && task.recurrence.days.length > 0) {
    return task.recurrence.days.includes(getDayIndex(date));
  }

  return true;
};

export const isRoutineCompletedOnDate = (task: UnifiedTask, date: Date): boolean => {
  if (!isRoutineTask(task)) return false;
  const isoDate = getIsoDate(date);
  return (task.completionHistory || []).includes(isoDate);
};

export const isTaskCompletedOnDate = (task: UnifiedTask, date: Date = new Date()): boolean => {
  if (isRoutineTask(task)) {
    return isRoutineCompletedOnDate(task, date);
  }

  return Boolean(task.completed);
};

export const getFocusableTasks = (tasks: UnifiedTask[], date: Date = new Date()): UnifiedTask[] => {
  return tasks.filter((task) => {
    if (isRoutineTask(task)) {
      return isRoutineScheduledOnDate(task, date) && !isRoutineCompletedOnDate(task, date);
    }

    return !task.completed;
  });
};

export const getActionableTasks = (data: AppData): UnifiedTask[] => {
  return data.tasks.filter(isActionableTask);
};

export const getActiveActionableTasks = (data: AppData): UnifiedTask[] => {
  return getActionableTasks(data).filter((task) => !task.completed);
};

export const getCompletedActionableTasks = (data: AppData): UnifiedTask[] => {
  return getActionableTasks(data).filter((task) => task.completed);
};

export const getRoutineTasks = (data: AppData): UnifiedTask[] => {
  return data.tasks.filter(isRoutineTask);
};

export const getAcademicTasks = (
  data: AppData,
  filter: 'all' | 'pending' | 'exams' = 'all'
): UnifiedTask[] => {
  const academicTasks = data.tasks.filter((task) => {
    return task.type === 'assignment' || (task.type === 'one-time' && task.category === 'academic');
  });

  if (filter === 'all') return academicTasks;
  if (filter === 'pending') return academicTasks.filter((task) => !task.completed);
  return academicTasks.filter((task) => Boolean(task.academic?.examType));
};

export const getScheduledRoutines = (data: AppData, date: Date = new Date()): UnifiedTask[] => {
  return getRoutineTasks(data).filter((task) => isRoutineScheduledOnDate(task, date));
};

export const getHighPriorityTasks = (data: AppData, limit: number = 5): UnifiedTask[] => {
  return getActiveActionableTasks(data)
    .filter((task) => task.priority === 'high' || task.type === 'assignment')
    .sort((a, b) => {
      const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return aTime - bTime;
    })
    .slice(0, limit);
};

export const getDashboardPendingItems = (
  data: AppData,
  date: Date = new Date(),
  limit?: number
): DashboardPendingItem[] => {
  const pendingTasks = getActiveActionableTasks(data).map((task) => ({
    ...task,
    source: 'task' as const,
  }));

  const pendingRoutines = getRoutineTasks(data)
    .filter((routine) => !isRoutineCompletedOnDate(routine, date))
    .map((routine) => ({
      ...routine,
      source: 'routine' as const,
      scheduledToday: isRoutineScheduledOnDate(routine, date),
    }));

  const merged = [...pendingTasks, ...pendingRoutines].sort((a, b) => {
    const aScheduled = a.source === 'routine' ? (a.scheduledToday ? 0 : 1) : 0;
    const bScheduled = b.source === 'routine' ? (b.scheduledToday ? 0 : 1) : 0;
    if (aScheduled !== bScheduled) return aScheduled - bScheduled;

    const byPriority = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (byPriority !== 0) return byPriority;

    const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
    if (aTime !== bTime) return aTime - bTime;

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bCreated - aCreated;
  });

  return typeof limit === 'number' ? merged.slice(0, limit) : merged;
};

export const getCompletionRate = (data: AppData): number => {
  const active = getActiveActionableTasks(data).length;
  const completed = getCompletedActionableTasks(data).length;
  const total = active + completed;
  if (total === 0) return 0;
  return Math.round((completed / total) * 100);
};

export const getActiveCategoryDistribution = (
  data: AppData,
  categories: UnifiedTask['category'][] = TASK_CATEGORY_ORDER
): CategoryDistributionItem[] => {
  const activeTasks = getActiveActionableTasks(data);

  return categories
    .map((category) => {
      const count = activeTasks.filter((task) => task.category === category).length;
      const percentage = activeTasks.length > 0 ? Math.round((count / activeTasks.length) * 100) : 0;
      return {
        name: category,
        count,
        percentage,
      };
    })
    .sort((a, b) => b.count - a.count);
};

export const getPendingCategoryDistribution = (
  data: AppData,
  date: Date = new Date(),
  categories: UnifiedTask['category'][] = TASK_CATEGORY_ORDER
): CategoryDistributionItem[] => {
  const pendingItems = getDashboardPendingItems(data, date);

  return categories
    .map((category) => {
      const count = pendingItems.filter((task) => task.category === category).length;
      const percentage = pendingItems.length > 0 ? Math.round((count / pendingItems.length) * 100) : 0;
      return {
        name: category,
        count,
        percentage,
      };
    })
    .sort((a, b) => b.count - a.count);
};

export const getDailyProgressSummary = (data: AppData, date: Date = new Date()) => {
  const activeTasks = getActiveActionableTasks(data);
  const completedTasks = getCompletedActionableTasks(data);
  const scheduledRoutines = getScheduledRoutines(data, date);
  const completedRoutines = scheduledRoutines.filter((task) => isRoutineCompletedOnDate(task, date));

  const totalItems = activeTasks.length + completedTasks.length + scheduledRoutines.length;
  const totalCompleted = completedTasks.length + completedRoutines.length;

  return {
    activeTasks,
    completedTasks,
    scheduledRoutines,
    completedRoutines,
    totalItems,
    totalCompleted,
    progress: totalItems > 0 ? Math.round((totalCompleted / totalItems) * 100) : 0,
  };
};

export const getWeeklyCompletionSeries = (data: AppData, anchorDate: Date = new Date()) => {
  const counts: Record<string, number> = {
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
    Sat: 0,
    Sun: 0,
  };

  let maxCount = 0;

  data.tasks.forEach((task) => {
    if (task.completionHistory && task.completionHistory.length > 0) {
      task.completionHistory.forEach((dateString) => {
        const parsed = parseDayString(dateString);
        if (Number.isNaN(parsed.getTime())) return;
        const dayName = DAY_NAMES[parsed.getDay()];
        if (!dayName || counts[dayName] === undefined) return;
        counts[dayName] += 1;
        if (counts[dayName] > maxCount) maxCount = counts[dayName];
      });
      return;
    }

    if (task.completed && task.dueDate) {
      const parsed = parseDayString(task.dueDate);
      if (Number.isNaN(parsed.getTime())) return;
      const dayName = DAY_NAMES[parsed.getDay()];
      if (!dayName || counts[dayName] === undefined) return;
      counts[dayName] += 1;
      if (counts[dayName] > maxCount) maxCount = counts[dayName];
    }
  });

  const anchorIndex = anchorDate.getDay();
  const activeLabel = DAY_NAMES[anchorIndex];

  return DAY_LABELS.map((label) => ({
    day: label,
    count: counts[label],
    val: maxCount > 0 ? Math.round((counts[label] / maxCount) * 100) : 0,
    active: label === activeLabel,
  }));
};

export const getWeeklyCompletionDelta = (data: AppData, anchorDate: Date = new Date()) => {
  const currentWeekStart = startOfDay(anchorDate);
  currentWeekStart.setDate(currentWeekStart.getDate() - 6);

  const previousWeekEnd = new Date(currentWeekStart);
  previousWeekEnd.setMilliseconds(-1);

  const previousWeekStart = startOfDay(previousWeekEnd);
  previousWeekStart.setDate(previousWeekStart.getDate() - 6);

  let currentWeekCount = 0;
  let previousWeekCount = 0;

  const countCompletion = (dateString: string) => {
    const parsed = parseDayString(dateString);
    if (Number.isNaN(parsed.getTime())) return;

    if (parsed >= currentWeekStart && parsed <= anchorDate) {
      currentWeekCount += 1;
    }

    if (parsed >= previousWeekStart && parsed <= previousWeekEnd) {
      previousWeekCount += 1;
    }
  };

  data.tasks.forEach((task) => {
    if (task.completionHistory && task.completionHistory.length > 0) {
      task.completionHistory.forEach(countCompletion);
      return;
    }

    if (task.completed && task.dueDate) {
      countCompletion(task.dueDate);
    }
  });

  const delta = currentWeekCount - previousWeekCount;
  if (delta > 0) return { label: `+${delta} vs last week`, direction: 'up' as const };
  if (delta < 0) return { label: `${delta} vs last week`, direction: 'down' as const };
  return { label: 'Steady pace', direction: 'flat' as const };
};

export const getConsistencyHeatmapData = (
  data: AppData,
  daysBack: number = 60,
  anchorDate: Date = new Date()
) => {
  const historyMap = new Map<string, number>();

  data.tasks.forEach((task) => {
    if (task.completionHistory && task.completionHistory.length > 0) {
      task.completionHistory.forEach((dateString) => {
        const currentCount = historyMap.get(dateString) || 0;
        historyMap.set(dateString, currentCount + 1);
      });
      return;
    }

    if (task.completed && task.dueDate) {
      const dateString = task.dueDate.split('T')[0];
      const currentCount = historyMap.get(dateString) || 0;
      historyMap.set(dateString, currentCount + 1);
    }
  });

  const result: { date: string; count: number; intensity: number }[] = [];
  for (let i = daysBack - 1; i >= 0; i--) {
    const date = new Date(anchorDate);
    date.setDate(anchorDate.getDate() - i);
    const isoDate = getIsoDate(date);
    const count = historyMap.get(isoDate) || 0;

    let intensity = 0;
    if (count > 0) intensity = 1;
    if (count > 2) intensity = 2;
    if (count > 4) intensity = 3;
    if (count > 6) intensity = 4;

    result.push({ date: isoDate, count, intensity });
  }

  return result;
};

export const applyRoutineCompletionForDate = (task: UnifiedTask, completed: boolean, date: Date) => {
  const todayIso = getIsoDate(date);
  const history = task.completionHistory || [];
  const isDoneToday = history.includes(todayIso);

  if (completed && !isDoneToday) {
    return {
      task: {
        ...task,
        completionHistory: [...history, todayIso],
        streak: task.streak + 1,
        completed: false,
      },
      action: 'completed' as const,
    };
  }

  if (!completed && isDoneToday) {
    return {
      task: {
        ...task,
        completionHistory: history.filter((day) => day !== todayIso),
        streak: Math.max(0, task.streak - 1),
        completed: false,
      },
      action: 'uncompleted' as const,
    };
  }

  return {
    task: {
      ...task,
      completed: false,
    },
    action: 'none' as const,
  };
};
