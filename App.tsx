
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import Layout from './components/Layout';
import { AppData, NavigationTab, UnifiedTask, UserState, ScheduleItem, Alarm, AlarmSettings, NowPlaying } from './types';
import { loadData, saveData } from './services/storage';
import { exchangeCode } from './services/strava';
import GlobalPlayer from './components/GlobalPlayer';
import { playSound, startAlarmLoop, stopAlarm, fireConfetti } from './services/sound';
import { getAIMode, ParsedSchedule } from './services/gemini';
import { sendNotification } from './services/notifications';
import { applyRoutineCompletionForDate, isRoutineCompletedOnDate, normalizeTaskCategory } from './selectors/tasks';
import { getTodayIsoDate } from './selectors/date';
import { AlertTriangle, Bell, BellOff, Timer, Trophy, X } from 'lucide-react';

const Dashboard = lazy(() => import('./components/Dashboard'));
const Academic = lazy(() => import('./components/Academic'));
const Daily = lazy(() => import('./components/Daily'));
const Strategy = lazy(() => import('./components/Strategy'));
const Analysis = lazy(() => import('./components/Analysis'));
const Finance = lazy(() => import('./components/Finance'));
const Settings = lazy(() => import('./components/Settings'));
const Onboarding = lazy(() => import('./components/Onboarding'));
const CommandCenter = lazy(() => import('./components/CommandCenter'));
const ZenMode = lazy(() => import('./components/ZenMode'));
const Music = lazy(() => import('./components/Music'));
const Cloud = lazy(() => import('./components/Cloud'));
const Health = lazy(() => import('./components/Health'));
const Projects = lazy(() => import('./components/Projects'));

const RESCHEDULE_PROMPT_KEY = 'AXIST_RESCHEDULE_PROMPT_DATE';
const ROUTINE_DAY_MIGRATION_KEY = 'AXIST_ROUTINE_DAYMAP_V2';

interface PendingNotification {
    id: string;
    title: string;
    body: string;
    shortLabel: string;
    priority: 'high' | 'medium' | 'low';
}

const toMinutes = (hhmm: string): number => {
    const [h, m] = hhmm.split(':').map(Number);
    return ((h || 0) * 60) + (m || 0);
};

const isWithinQuietHours = (date: Date, settings?: AlarmSettings): boolean => {
    const quiet = settings?.quietHours;
    if (!quiet?.enabled) return false;

    const nowMinutes = date.getHours() * 60 + date.getMinutes();
    const startMinutes = toMinutes(quiet.start || '22:00');
    const endMinutes = toMinutes(quiet.end || '07:00');

    if (startMinutes === endMinutes) return true;
    if (startMinutes < endMinutes) {
        return nowMinutes >= startMinutes && nowMinutes < endMinutes;
    }
    return nowMinutes >= startMinutes || nowMinutes < endMinutes;
};

const getQuietHoursEnd = (date: Date, settings?: AlarmSettings): Date | null => {
    if (!isWithinQuietHours(date, settings)) return null;

    const quiet = settings?.quietHours;
    if (!quiet) return null;

    const nowMinutes = date.getHours() * 60 + date.getMinutes();
    const startMinutes = toMinutes(quiet.start || '22:00');
    const endMinutes = toMinutes(quiet.end || '07:00');

    const quietEnd = new Date(date);
    quietEnd.setSeconds(0, 0);

    if (startMinutes < endMinutes) {
        quietEnd.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
        return quietEnd;
    }

    if (nowMinutes < endMinutes) {
        quietEnd.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
        return quietEnd;
    }

    quietEnd.setDate(quietEnd.getDate() + 1);
    quietEnd.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
    return quietEnd;
};

const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const ModuleFallback: React.FC<{ label?: string }> = ({ label = 'Loading module...' }) => (
    <div className="w-full h-full min-h-[180px] flex items-center justify-center text-indigo-500 text-sm font-semibold animate-pulse">
        {label}
    </div>
);

const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavigationTab>('dashboard');
  const [data, setData] = useState<AppData | null>(null);
    const aiMode = useMemo(() => getAIMode(), []);
  
  // Command Center State
  const [isCommandOpen, setCommandOpen] = useState(false);
  const [commandMode, setCommandMode] = useState<'task' | 'routine' | 'class' | 'assignment' | 'asset' | 'transaction'>('task');
  const [commandInitialData, setCommandInitialData] = useState<any>(null);
  const [commandKey, setCommandKey] = useState(0); 

  // Global Zen Mode State
  const [isZenOpen, setZenOpen] = useState(false);
  // Player global (Fase 7) — hidup di App level agar musik tidak berhenti saat pindah tab
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);

  // Alarm State
  const [ringingAlarm, setRingingAlarm] = useState<Alarm | null>(null);

  // Level Up State
  const [levelUpData, setLevelUpData] = useState<{ prev: number, new: number } | null>(null);
    const [saveWarning, setSaveWarning] = useState<string | null>(null);
    const [aiBannerDismissed, setAiBannerDismissed] = useState(false);
    const [pendingNotifications, setPendingNotifications] = useState<PendingNotification[]>([]);
    const [lastDigestSentAt, setLastDigestSentAt] = useState(0);
    const [reschedulePrompt, setReschedulePrompt] = useState<{ ids: string[]; count: number } | null>(null);

  // Initialize Data
  useEffect(() => {
    const loaded = loadData();
    setData(loaded);
  }, []);

  // Strava OAuth callback (Fase 7) — Strava redirect balik ke origin dengan ?code&state
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('state') === 'strava-auth' && params.get('code')) {
      exchangeCode(params.get('code')!).then(tokens => {
        // Bersihkan query dari URL apapun hasilnya
        window.history.replaceState({}, '', window.location.pathname);
        if (tokens) {
          setCurrentTab('health');
          sendNotification('Strava Terhubung', `Halo ${tokens.athleteName || 'athlete'}! Buka tab Health untuk sync aktivitas.`);
        }
      });
    }
  }, []);

  // Theme Handling — 'auto' mengikuti prefers-color-scheme OS (0.6)
  useEffect(() => {
      if (!data?.user) return;
      const html = document.documentElement;
      const mq = window.matchMedia('(prefers-color-scheme: dark)');

      const applyTheme = () => {
          const isDark = data.user.theme === 'dark' || (data.user.theme === 'auto' && mq.matches);
          html.classList.toggle('dark', isDark);
      };
      applyTheme();

      // Saat auto: ikuti perubahan preferensi OS secara live
      if (data.user.theme === 'auto') {
          mq.addEventListener('change', applyTheme);
          return () => mq.removeEventListener('change', applyTheme);
      }
  }, [data?.user.theme]);

  // Persistence effect
  useEffect(() => {
    if (data) {
      const saved = saveData(data);
      if (!saved) {
        setSaveWarning('Perubahan terbaru belum tersimpan. Cek kapasitas browser storage lalu refresh aplikasi.');
      } else {
        setSaveWarning(null);
      }
    }
  }, [data]);

  // One-time migration: old Command Center routine day mapping used Mon->0 ... Sun->6.
  // Normalize to JS day index used by selectors (Sun=0 ... Sat=6).
  useEffect(() => {
      if (!data) return;
      if (localStorage.getItem(ROUTINE_DAY_MIGRATION_KEY) === 'done') return;

      let hasChanges = false;
      const migratedTasks = data.tasks.map(task => {
          if (task.type !== 'routine' || !task.recurrence?.days || task.recurrence.days.length === 0) {
              return task;
          }

          const shifted = Array.from(new Set(task.recurrence.days.map(day => (day + 1) % 7))).sort((a, b) => a - b);
          const unchanged =
              shifted.length === task.recurrence.days.length &&
              shifted.every((day, idx) => day === task.recurrence!.days[idx]);

          if (unchanged) {
              return task;
          }

          hasChanges = true;
          return {
              ...task,
              recurrence: {
                  ...task.recurrence,
                  days: shifted,
              },
              updatedAt: new Date().toISOString(),
          };
      });

      if (hasChanges) {
          setData(prev => (prev ? { ...prev, tasks: migratedTasks } : prev));
      }

      localStorage.setItem(ROUTINE_DAY_MIGRATION_KEY, 'done');
  }, [data]);

  const queueNotification = (item: PendingNotification) => {
      setPendingNotifications(prev => {
          if (prev.some(existing => existing.id === item.id)) return prev;
          return [...prev, item];
      });
  };

  const dispatchTaskReminder = (task: UnifiedTask) => {
      if (!data) return;

      const reminderBody = `${task.priority.toUpperCase()}: ${task.title}`;
      const reminder: PendingNotification = {
          id: `${task.id}-${task.reminder?.date || 'reminder'}`,
          title: 'Reminder',
          body: reminderBody,
          shortLabel: task.title,
          priority: task.priority
      };

      const quietActive = isWithinQuietHours(new Date(), data.alarmSettings);
      const allowHighPriority = data.alarmSettings?.quietHours?.allowHighPriority ?? true;
      const batchingEnabled = data.alarmSettings?.notificationBatching?.enabled ?? true;

      if (task.priority === 'high' && (!quietActive || allowHighPriority)) {
          sendNotification(reminder.title, reminder.body);
          playSound(task.reminder?.sound || 'ping');
          return;
      }

      if (quietActive || batchingEnabled) {
          queueNotification(reminder);
          return;
      }

      sendNotification(reminder.title, reminder.body);
      playSound(task.reminder?.sound || 'ping');
  };

  useEffect(() => {
      if (!data || pendingNotifications.length === 0) return;

      const timerId = setInterval(() => {
          const now = Date.now();
          const nowDate = new Date(now);
          if (isWithinQuietHours(nowDate, data.alarmSettings)) return;

          const batching = data.alarmSettings?.notificationBatching;
          const windowMs = Math.max(1, batching?.windowMinutes || 10) * 60 * 1000;
          if (now - lastDigestSentAt < windowMs) return;

          const maxItems = Math.max(1, batching?.maxItemsPerDigest || 5);
          const digestItems = pendingNotifications.slice(0, maxItems);
          if (digestItems.length === 0) return;

          if (digestItems.length === 1) {
              sendNotification(digestItems[0].title, digestItems[0].body);
          } else {
              sendNotification(
                  `${digestItems.length} pending reminders`,
                  digestItems.map(item => `• ${item.shortLabel}`).join(' | ')
              );
          }

          playSound('ping');
          setPendingNotifications(prev => prev.filter(item => !digestItems.some(d => d.id === item.id)));
          setLastDigestSentAt(now);
      }, 15000);

      return () => clearInterval(timerId);
  }, [data, lastDigestSentAt, pendingNotifications]);

  // --- ALARM CHECKER LOOP ---
  useEffect(() => {
      if (!data) return;

      const checkAlarms = () => {
          const now = new Date();
          const currentHM = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
          const currentDay = now.getDay();
          
          if (!data.alarms) return;

          data.alarms.forEach(alarm => {
              if (alarm.active && !ringingAlarm) {
                  // Check active days
                  let shouldRing = false;
                  if (alarm.repeat === 'once' || alarm.repeat === 'daily') shouldRing = true;
                  else if (alarm.repeat === 'weekdays' && currentDay >= 1 && currentDay <= 5) shouldRing = true;
                  else if (alarm.repeat === 'weekends' && (currentDay === 0 || currentDay === 6)) shouldRing = true;
                  else if (alarm.repeat === 'custom' && alarm.customDays.includes(currentDay)) shouldRing = true;

                  // Check Time (Handle Snooze Logic)
                  if (alarm.snoozedUntil) {
                      // Parse ISO string
                      const snoozeDate = new Date(alarm.snoozedUntil);
                      if (now >= snoozeDate) {
                          triggerAlarm(alarm);
                      }
                  } else {
                      // Trigger Normal
                      if (shouldRing && alarm.time === currentHM && now.getSeconds() === 0) {
                          triggerAlarm(alarm);
                      }
                  }
              }
          });
      };
      
      const triggerAlarm = (alarm: Alarm) => {
          const quietActive = isWithinQuietHours(new Date(), data.alarmSettings);
          if (quietActive) {
              const quietEnd = getQuietHoursEnd(new Date(), data.alarmSettings);
              if (quietEnd) {
                  const updatedAlarms = data.alarms.map(a =>
                      a.id === alarm.id ? { ...a, snoozedUntil: quietEnd.toISOString(), active: true } : a
                  );
                  setData(prev => prev ? { ...prev, alarms: updatedAlarms } : prev);
                  sendNotification('Alarm deferred by Quiet Hours', `${alarm.label} rescheduled to ${formatTime(quietEnd)}`);
                  return;
              }
          }

          setRingingAlarm(alarm);
          startAlarmLoop(alarm.ringtone, alarm.isCustomRingtone, alarm.ringtone, data.alarmSettings?.volume || 80);
          sendNotification("Alarm Triggered", alarm.label);
          
          // Reset snooze
          if (alarm.snoozedUntil) {
              const newData = { ...data };
              const idx = newData.alarms.findIndex(a => a.id === alarm.id);
              if (idx > -1) {
                  newData.alarms[idx].snoozedUntil = undefined;
                  if (alarm.repeat === 'once') newData.alarms[idx].active = false;
                  setData(newData);
              }
          } else if (alarm.repeat === 'once') {
               const newData = { ...data };
               const idx = newData.alarms.findIndex(a => a.id === alarm.id);
               if (idx > -1) {
                   newData.alarms[idx].active = false;
                   setData(newData);
               }
          }
      };

      const intervalId = setInterval(checkAlarms, 1000); 
      return () => clearInterval(intervalId);
  }, [data, ringingAlarm]);

  // Alarm Actions
  const handleDismiss = () => {
      stopAlarm();
      setRingingAlarm(null);
  };

  const handleSnooze = () => {
      stopAlarm();
      if (!ringingAlarm || !data) return;
      
      const duration = data.alarmSettings?.snoozeDuration || 5;
      const snoozeUntil = new Date();
      snoozeUntil.setMinutes(snoozeUntil.getMinutes() + duration);

      const updatedAlarms = data.alarms.map(a => 
          a.id === ringingAlarm.id ? { ...a, snoozedUntil: snoozeUntil.toISOString(), active: true } : a
      );

      setData({ ...data, alarms: updatedAlarms });
      setRingingAlarm(null);
  };

  // --- UNIFIED REMINDER CHECKER ---
  useEffect(() => {
      if (!data || !data.setupComplete) return;
      const checkReminders = () => {
          const now = new Date();
          let dataChanged = false;
          
          // Check Unified Tasks (covers One-Time, Assignments)
          const updatedTasks = data.tasks.map(task => {
              if (task.reminder && task.reminder.enabled && !task.reminder.notified) {
                  const reminderTime = new Date(task.reminder.date);
                  if (now >= reminderTime) {
                      dispatchTaskReminder(task);
                      dataChanged = true;
                      return { ...task, reminder: { ...task.reminder, notified: true } };
                  }
              }
              return task;
          });

          if (dataChanged) {
              setData(prev => prev ? { ...prev, tasks: updatedTasks } : null);
          }
      };
      const intervalId = setInterval(checkReminders, 30000); 
      return () => clearInterval(intervalId);
  }, [data]);

  useEffect(() => {
      if (!data || !data.setupComplete || reschedulePrompt) return;

      const today = getTodayIsoDate();
      const alreadyPrompted = localStorage.getItem(RESCHEDULE_PROMPT_KEY) === today;
      if (alreadyPrompted) return;

      const overdueTasks = data.tasks.filter(task => {
          if (task.completed || !task.dueDate) return false;
          if (task.type !== 'one-time' && task.type !== 'assignment') return false;
          const dueDay = task.dueDate.split('T')[0];
          return dueDay < today;
      });

      if (overdueTasks.length > 0) {
          setReschedulePrompt({ ids: overdueTasks.map(task => task.id), count: overdueTasks.length });
      }
  }, [data, reschedulePrompt]);

  const markReschedulePromptSeen = () => {
      localStorage.setItem(RESCHEDULE_PROMPT_KEY, getTodayIsoDate());
  };

  const handleRescheduleOverdue = (offsetDays: number) => {
      if (!data || !reschedulePrompt) return;
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + offsetDays);
      const targetISO = targetDate.toISOString();

      const updatedTasks = data.tasks.map(task =>
          reschedulePrompt.ids.includes(task.id) ? { ...task, dueDate: targetISO, updatedAt: new Date().toISOString() } : task
      );

      setData({ ...data, tasks: updatedTasks });
      setReschedulePrompt(null);
      markReschedulePromptSeen();
      playSound('success');
  };

  const handleDismissReschedule = () => {
      setReschedulePrompt(null);
      markReschedulePromptSeen();
  };

  const handleOnboardingComplete = (name: string, avatar: string, collection: string, focusData: any) => {
      if (!data) return;
      setData({
          ...data,
          setupComplete: true,
          user: {
              ...data.user,
              name,
              avatar,
              avatarCollection: collection,
              rank: "Operative",
              primaryFocus: focusData.focus,
              gpaTarget: focusData.gpaTarget,
              onboardingCompleted: true
          }
      });
  };

  const handleAddTask = (title: string, priority: 'high' | 'medium' | 'low' = 'medium', category: string = 'personal') => {
    handleUniversalAdd('task', { title, priority, category });
  };

  // --- CENTRALIZED ADD (Phase 1) ---
  const handleUniversalAdd = (type: string, payload: any) => {
      setData(prevData => {
          if (!prevData) return null;
          
          const id = Date.now().toString() + Math.random().toString(36).slice(2, 7);
          const now = new Date().toISOString();

          // UNIFIED TASK HANDLING
          if (type === 'task' || type === 'routine' || type === 'assignment') {
              const internalType = type === 'task' ? 'one-time' : type;
              const normalizedCategory = type === 'assignment'
                  ? 'academic'
                  : normalizeTaskCategory(payload.category);

              const newTask: UnifiedTask = {
                  id,
                  title: payload.title,
                  type: internalType as any,
                  category: normalizedCategory,
                  priority: payload.priority || 'medium',
                  completed: false,
                  streak: 0,
                  completionHistory: [],
                  createdAt: now,
                  updatedAt: now,
                  // Specific mappings
                  dueDate: payload.date || payload.deadline || (type === 'task' ? now : undefined),
                  recurrence: type === 'routine' ? {
                      type: payload.frequency || 'daily',
                      days: payload.days || [0,1,2,3,4,5,6]
                  } : undefined,
                  academic: type === 'assignment' ? {
                      subject: payload.subject || 'General'
                  } : undefined,
                  reminder: payload.reminder,
                  items: payload.items 
              };
              return { ...prevData, tasks: [newTask, ...prevData.tasks] };
          } 
          else if (type === 'class') {
              const newClass = { ...payload, id };
              return { ...prevData, schedule: [...prevData.schedule, newClass] };
          } 
          else if (type === 'asset') {
              const newAsset = { ...payload, id };
              return { ...prevData, assets: [...prevData.assets, newAsset] };
          } 
          else if (type === 'transaction') {
              const newTrans = { ...payload, id, date: payload.date || now };
              return { ...prevData, transactions: [newTrans, ...prevData.transactions] };
          }
          return prevData;
      });
  };

  // Handlers
  const handleAddClass = (classData: any) => {
    if (!data) return;
    const items = Array.isArray(classData) ? classData : [classData];
    const newItems = items.map((item: any) => ({
      ...item,
      id: item.id || Date.now().toString() + Math.random().toString().slice(2, 5)
    }));
    setData({ ...data, schedule: [...data.schedule, ...newItems] });
  };

  const handleUpdateClass = (id: string, updates: Partial<ScheduleItem>) => {
    if (!data) return;
    setData({
      ...data,
      schedule: data.schedule.map(s => s.id === id ? { ...s, ...updates } : s)
    });
  };

  const handleBulkDeleteClasses = (ids: string[]) => {
    if (!data) return;
    setData({
      ...data,
      schedule: data.schedule.filter(s => !ids.includes(s.id))
    });
  };

  const handleDelete = (type: string, id: string) => {
      if (!data) return;
      if (type === 'class') {
          setData({ ...data, schedule: data.schedule.filter(s => s.id !== id) });
      } else if (type === 'asset') {
          setData({ ...data, assets: data.assets.filter(a => a.id !== id) });
      } else if (type === 'transaction') {
          setData({ ...data, transactions: data.transactions.filter(t => t.id !== id) });
      } else if (type === 'task' || type === 'routine' || type === 'assignment') {
          setData({ ...data, tasks: data.tasks.filter(t => t.id !== id) });
      }
  };

  // --- DYNAMIC RECALCULATION ---
  const recalculateBalance = (tasks: UnifiedTask[]) => {
      const counts: Record<string, number> = { academic: 0, business: 0, spiritual: 0, health: 0, financial: 0, personal: 0 };
      
      tasks.forEach(t => {
          if (t.completed || (t.completionHistory && t.completionHistory.length > 0)) {
              const weight = t.type === 'routine' ? t.completionHistory.length : 1;
              const cat = t.category || 'personal';
              if (counts[cat] !== undefined) counts[cat] += weight;
          }
      });

      const normalize = (val: number) => Math.min(100, Math.round(val * 5));

      return {
          academic: normalize(counts.academic),
          business: normalize(counts.business),
          spiritual: normalize(counts.spiritual),
          health: normalize(counts.health),
          financial: normalize(counts.financial),
          personal: normalize(counts.personal)
      };
  };

  const calculateUserStats = (currentXp: number, currentStreak: number, isCompletion: boolean) => {
      let newXp = currentXp;
      let newStreak = currentStreak;

      if (isCompletion) {
          newXp += 50;
          newStreak += 1; 
      } else {
          newXp = Math.max(0, newXp - 50);
      }

      const prevLevel = Math.floor(currentXp / 1000) + 1;
      const newLevel = Math.floor(newXp / 1000) + 1;
      
      if (newLevel > prevLevel) {
          fireConfetti();
          playSound('success');
          setLevelUpData({ prev: prevLevel, new: newLevel });
      }

      let rank = "Novice";
      if (newLevel > 2) rank = "Operative";
      if (newLevel > 5) rank = "Strategist";
      if (newLevel > 10) rank = "Visionary";
      if (newLevel > 20) rank = "Legend";

      return { xp: newXp, streak: newStreak, level: newLevel, rank };
  }

  const handleUpdateTask = (taskId: string, completed: boolean) => {
    if (!data) return;

    let completionAction: 'completed' | 'uncompleted' | 'none' = 'none';
    const currentDate = new Date();

    const updatedTasks = data.tasks.map(t => {
        if (t.id === taskId) {
            if (t.type === 'routine') {
                const routineResult = applyRoutineCompletionForDate(t, completed, currentDate);
                completionAction = routineResult.action;
                return routineResult.task;
            }

            if (t.completed === completed) {
                completionAction = 'none';
                return t;
            }

            completionAction = completed ? 'completed' : 'uncompleted';
            return { ...t, completed };
        }
        return t;
    });

    if (completionAction === 'none') {
        setData({
            ...data,
            tasks: updatedTasks
        });
        return;
    }

    const stats = calculateUserStats(data.user.xp, data.user.streak, completionAction === 'completed');
    const newBalance = recalculateBalance(updatedTasks);

    setData({
        ...data,
        tasks: updatedTasks,
        user: { ...data.user, ...stats, balance: newBalance }
    });
  };

  const handleToggleRoutine = (routineId: string) => {
      if (!data) return;
      const routine = data.tasks.find(task => task.id === routineId && task.type === 'routine');
      if (!routine) return;

      const isDoneToday = isRoutineCompletedOnDate(routine, new Date());
      handleUpdateTask(routineId, !isDoneToday);
  };

  const handleSaveUser = (user: UserState) => {
      if(!data) return;
      setData({...data, user});
  };

  const handleReset = () => {
      localStorage.clear();
      window.location.reload();
  };

  const handleToggleTheme = () => {
      if (!data) return;
      const newTheme = data.user.theme === 'dark' ? 'light' : 'dark';
      playSound('click');
      setData({ ...data, user: { ...data.user, theme: newTheme } });
  };

  const handleImportSchedule = (parsed: ParsedSchedule) => {
      if (!data) return;
      const now = new Date().toISOString();
      
      const newClasses: ScheduleItem[] = parsed.classes.map((c, i) => ({
          id: `ai-class-${Date.now()}-${i}`,
          name: c.name || 'Unknown Class',
          day: c.day,
          time: c.time || '08:00',
          room: c.room || 'TBA',
          type: 'Lecture'
      }));

      const newExams: ScheduleItem[] = parsed.exams.map((e, i) => {
          const date = new Date(e.date);
          return {
            id: `ai-exam-${Date.now()}-${i}`,
            name: `EXAM: ${e.name}`,
            day: date.getDay(),
            time: e.time || '09:00',
            room: e.room || 'Hall',
            type: 'Exam'
          };
      });

      const newTasks: UnifiedTask[] = parsed.tasks.map((t, i) => ({
          id: `ai-task-${Date.now()}-${i}`,
          title: t.title,
          type: 'one-time',
          completed: false,
          category: 'academic',
          dueDate: new Date(t.date).toISOString(),
          priority: 'high',
          streak: 0,
          completionHistory: [],
          createdAt: now,
          updatedAt: now
      }));

      setData({
          ...data,
          schedule: [...data.schedule, ...newClasses, ...newExams],
          tasks: [...data.tasks, ...newTasks]
      });
  };

  const handleTabChange = (tab: NavigationTab) => {
      playSound('click');
      setCurrentTab(tab);
  };

  const openCommand = (mode: any = 'task', initialData: any = null) => {
      setCommandMode(mode);
      setCommandInitialData(initialData);
      setCommandOpen(true);
      setCommandKey(prev => prev + 1); 
  };

  if (!data) return <div className="min-h-screen flex items-center justify-center bg-[#0f172a] text-indigo-500 font-bold animate-pulse">Initializing System v6...</div>;

  if (!data.setupComplete) {
      return (
          <Suspense fallback={<ModuleFallback label="Loading onboarding..." />}>
              <Onboarding onComplete={handleOnboardingComplete} />
          </Suspense>
      );
  }

  const renderContent = () => {
    // Pass raw 'data' to all components. No more 'virtualData'.
    switch (currentTab) {
      case 'dashboard': return <Dashboard 
          data={data} 
          onAddTask={handleAddTask} 
          onUpdateTask={handleUpdateTask} 
          onToggleRoutine={handleToggleRoutine}
          onNavigate={handleTabChange} 
          onOpenCommand={openCommand}
          onSaveAlarms={(alarms) => setData({...data, alarms})}
          onSaveAlarmSettings={(settings) => setData({...data, alarmSettings: settings})}
          onOpenZen={() => setZenOpen(true)}
      />;
      case 'academic': return <Academic 
          data={data} 
          onOpenCommand={(m, d) => openCommand(m, d)} 
          onDelete={handleDelete}
          onImportSchedule={handleImportSchedule}
          onAddClass={handleAddClass}
          onUpdateClass={handleUpdateClass}
          onBulkDeleteClasses={handleBulkDeleteClasses}
      />;
      case 'daily': return <Daily 
          data={data}
          onUpdateTask={handleUpdateTask} 
          onToggleRoutine={handleToggleRoutine} 
          onOpenCommand={(mode = 'task') => openCommand(mode)} 
          onDeleteRoutine={(id) => handleDelete('routine', id)} 
          onAdd={handleUniversalAdd}
      />;
      case 'finance': return <Finance data={data} onOpenCommand={openCommand} onDelete={handleDelete} />;
      case 'strategy': return <Strategy data={data} onOpenCommand={openCommand} onImportSchedule={handleImportSchedule} />;
      case 'analysis': return <Analysis data={data} />;
      case 'settings': return <Settings data={data} onSave={handleSaveUser} onReset={handleReset} />;
      case 'music': return <Music
          links={data.musicLinks || []}
          onAddLink={(link) => setData(prev => prev ? { ...prev, musicLinks: [link, ...(prev.musicLinks || [])] } : prev)}
          onDeleteLink={(id) => setData(prev => prev ? { ...prev, musicLinks: (prev.musicLinks || []).filter(l => l.id !== id) } : prev)}
          nowPlaying={nowPlaying}
          onPlay={setNowPlaying}
      />;
      case 'cloud': return <Cloud data={data} onRestore={(restored) => setData(restored)} />;
      case 'health': return <Health
          entries={data.health || []}
          onUpdate={(entries) => setData(prev => prev ? { ...prev, health: entries } : prev)}
      />;
      case 'projects': return <Projects
          projects={data.projects || []}
          onUpdate={(projects) => setData(prev => prev ? { ...prev, projects } : prev)}
      />;
      default: return null;
    }
  };

  return (
    <Layout 
        currentTab={currentTab} 
        onTabChange={handleTabChange} 
        user={data.user} 
        onZenToggle={() => setZenOpen(true)}
        onThemeToggle={handleToggleTheme}
    >
      <Suspense fallback={<ModuleFallback />}>
          {renderContent()}
      </Suspense>

      {isZenOpen && (
          <Suspense fallback={<ModuleFallback label="Loading focus mode..." />}>
              <ZenMode isOpen={isZenOpen} onClose={() => setZenOpen(false)} tasks={data.tasks} />
          </Suspense>
      )}

      {/* Player global — musik terus berputar saat pindah tab (Fase 7) */}
      <GlobalPlayer nowPlaying={nowPlaying} onClose={() => setNowPlaying(null)} />

      {isCommandOpen && (
          <Suspense fallback={<ModuleFallback label="Loading command center..." />}>
              <CommandCenter
                key={commandKey}
                isOpen={isCommandOpen}
                onClose={() => {
                    setCommandOpen(false);
                    setCommandInitialData(null);
                }}
                initialMode={commandMode}
                initialData={commandInitialData}
                onAdd={handleUniversalAdd}
                user={data.user}
              />
          </Suspense>
      )}

      {saveWarning && (
          <div className="fixed top-4 right-4 z-[260] max-w-md rounded-2xl border border-amber-300/60 bg-amber-50 text-amber-900 shadow-lg px-4 py-3 flex items-start gap-3 dark:bg-amber-900/20 dark:border-amber-500/40 dark:text-amber-200">
              <AlertTriangle size={18} className="mt-0.5 flex-none" />
              <div className="text-xs font-semibold leading-relaxed">{saveWarning}</div>
              <button
                  onClick={() => setSaveWarning(null)}
                  className="ml-auto text-amber-700 dark:text-amber-300 hover:opacity-70"
                  aria-label="Close save warning"
              >
                  <X size={16} />
              </button>
          </div>
      )}

      {aiMode.fallback && !aiBannerDismissed && (
          <div className="fixed top-4 left-4 z-[255] max-w-md rounded-2xl border border-indigo-300/60 bg-indigo-50 text-indigo-900 shadow-lg px-4 py-3 flex items-start gap-3 dark:bg-indigo-900/25 dark:border-indigo-500/40 dark:text-indigo-200">
              <AlertTriangle size={18} className="mt-0.5 flex-none" />
              <div className="text-xs font-semibold leading-relaxed">
                  AI demo mode aktif. Fitur AI berjalan dengan fallback karena API key belum terkonfigurasi.
              </div>
              <button
                  onClick={() => setAiBannerDismissed(true)}
                  className="ml-auto text-indigo-700 dark:text-indigo-300 hover:opacity-70"
                  aria-label="Close AI mode info"
              >
                  <X size={16} />
              </button>
          </div>
      )}

      {reschedulePrompt && (
          <div className="fixed inset-0 z-[280] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-6">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Missed Tasks Detected</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Ada {reschedulePrompt.count} task yang sudah lewat deadline. Mau dijadwalkan ulang supaya dashboard tetap bersih?
                  </p>
                  <div className="mt-5 grid grid-cols-1 gap-2">
                      <button
                          onClick={() => handleRescheduleOverdue(0)}
                          className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-500 transition-colors"
                      >
                          Reschedule ke Hari Ini
                      </button>
                      <button
                          onClick={() => handleRescheduleOverdue(1)}
                          className="w-full py-3 rounded-xl bg-violet-600 text-white font-bold hover:bg-violet-500 transition-colors"
                      >
                          Reschedule ke Besok
                      </button>
                      <button
                          onClick={handleDismissReschedule}
                          className="w-full py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                          Keep Original Dates
                      </button>
                  </div>
              </div>
          </div>
      )}

      {ringingAlarm && (
          <div className="fixed inset-0 z-[300] bg-indigo-900/95 flex flex-col items-center justify-center p-6 animate-in zoom-in duration-500">
               <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 to-purple-600/20 animate-pulse-slow"></div>
               <div className="relative z-10 text-center space-y-8 max-w-sm w-full">
                   <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center mx-auto shadow-[0_0_50px_rgba(255,255,255,0.5)] animate-bounce">
                       <Bell size={48} className="text-indigo-600" />
                   </div>
                   <div className="space-y-2">
                       <p className="text-indigo-200 uppercase tracking-[0.3em] font-bold animate-pulse">Alarm Active</p>
                       <h1 className="text-6xl font-black text-white">{ringingAlarm.time}</h1>
                       <p className="text-2xl font-bold text-white/80">{ringingAlarm.label}</p>
                   </div>
                   <div className="grid grid-cols-2 gap-4 w-full pt-8">
                       <button onClick={handleSnooze} className="py-4 rounded-2xl bg-white/10 border border-white/20 text-white font-black uppercase tracking-wide hover:bg-white/20 transition-all flex flex-col items-center justify-center gap-1">
                           <Timer size={24} /> Snooze {data.alarmSettings?.snoozeDuration || 5}m
                       </button>
                       <button onClick={handleDismiss} className="py-4 rounded-2xl bg-white text-indigo-900 font-black uppercase tracking-wide hover:scale-105 active:scale-95 transition-all shadow-xl flex flex-col items-center justify-center gap-1">
                           <BellOff size={24} /> Dismiss
                       </button>
                   </div>
               </div>
          </div>
      )}
      {levelUpData && (
          <div className="fixed inset-0 z-[400] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-500">
              <div className="bg-gradient-to-b from-indigo-900 to-slate-900 p-8 rounded-[3rem] text-center border-4 border-indigo-500/50 shadow-[0_0_100px_rgba(79,70,229,0.5)] max-w-sm w-full relative overflow-hidden">
                  <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
                  <button onClick={() => setLevelUpData(null)} className="absolute top-6 right-6 text-white/50 hover:text-white"><X size={24}/></button>
                  
                  <div className="relative z-10 space-y-6">
                      <div className="w-32 h-32 mx-auto bg-indigo-500 rounded-full flex items-center justify-center shadow-2xl shadow-indigo-500/50 animate-bounce">
                          <Trophy size={64} className="text-white" />
                      </div>
                      <div className="space-y-2">
                          <h2 className="text-4xl font-black text-white uppercase italic tracking-tighter">Level Up!</h2>
                          <div className="flex items-center justify-center gap-4 text-2xl font-bold text-indigo-300">
                              <span className="opacity-50">{levelUpData.prev}</span>
                              <span className="text-white">→</span>
                              <span className="text-white scale-125">{levelUpData.new}</span>
                          </div>
                      </div>
                      <div className="pt-4">
                          <div className="bg-white/10 p-4 rounded-2xl border border-white/10">
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Current Rank</p>
                              <p className="text-xl font-black text-white">{data.user.rank}</p>
                          </div>
                      </div>
                      <button onClick={() => setLevelUpData(null)} className="w-full py-4 bg-white text-indigo-900 font-black rounded-2xl uppercase tracking-widest hover:scale-105 transition-transform">
                          Continue
                      </button>
                  </div>
              </div>
          </div>
      )}
    </Layout>
  );
};

export default App;
