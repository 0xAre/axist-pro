
import React, { useEffect, useState, useMemo } from 'react';
import { AppData, NavigationTab, Alarm, AlarmSettings } from '../types';
import { generateDailyQuote } from '../services/gemini';
import { 
    Clock, Activity, Flame, ArrowRight, Bell, 
    CheckCircle2, Target, Plus, Layout, Sparkles, 
    RefreshCw, TrendingUp, PieChart,
    ListTodo, History, Check, Circle
} from 'lucide-react';
import { playSound } from '../services/sound';
import { getNextClass, getTodaysSchedule } from '../selectors/schedule';
import { getFinanceSummary, getRecentTransactions } from '../selectors/finance';
import {
    getDashboardPendingItems,
    getTaskCategoryLabel,
    getPendingCategoryDistribution,
    getCompletedActionableTasks,
    getCompletionRate,
    getWeeklyCompletionDelta,
    getWeeklyCompletionSeries,
} from '../selectors/tasks';
import ZenMode from './ZenMode';
import AlarmManager from './AlarmManager';

interface Props {
  data: AppData;
  onUpdateTask: (taskId: string, completed: boolean) => void;
  onToggleRoutine?: (routineId: string) => void; 
  onAddTask: (title: string, priority: 'high' | 'medium' | 'low', category?: string) => void;
  onNavigate: (tab: NavigationTab) => void;
  onOpenCommand: (mode: 'task' | 'class' | 'assignment' | 'asset' | 'transaction') => void;
  onSaveAlarms: (alarms: Alarm[]) => void;
  onSaveAlarmSettings: (settings: AlarmSettings) => void;
}

const Dashboard: React.FC<Props> = ({ 
  data, 
  onAddTask, 
  onUpdateTask,
  onNavigate, 
  onOpenCommand, 
  onSaveAlarms, 
  onSaveAlarmSettings 
}) => {
  const [quote, setQuote] = useState<string>("");
  const [zenOpen, setZenOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Widget State
    const [listTab, setListTab] = useState<'pending' | 'priority' | 'history' | 'schedule' | 'finance'>('pending');
  const [completingIds, setCompletingIds] = useState<Set<string>>(new Set());
    const [quickTaskTitle, setQuickTaskTitle] = useState('');

  useEffect(() => {
    generateDailyQuote().then(setQuote);
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const now = new Date();
  const timeString = currentTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
  const dateString = new Intl.DateTimeFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);

    const pendingItems = useMemo(() => getDashboardPendingItems(data, currentTime), [data, currentTime]);
  const completedTasks = useMemo(() => getCompletedActionableTasks(data), [data]);
    const highPriorityTasks = useMemo(
            () => pendingItems.filter((task) => task.priority === 'high' || task.type === 'assignment').slice(0, 8),
            [pendingItems]
    );
  const nextClass = useMemo(() => getNextClass(data.schedule, currentTime), [data.schedule, currentTime]);

  const nextClassStatus = useMemo(() => {
      if (!nextClass) {
          return { trend: 'Free Schedule', urgent: false };
      }

      const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const sameDay = nextClass.day === currentTime.getDay();
      if (!sameDay) {
          return { trend: `${dayLabels[nextClass.day]} ${nextClass.time}`, urgent: false };
      }

      const [hour, minute] = nextClass.time.split(':').map(Number);
      const classTime = new Date(currentTime);
      classTime.setHours(hour || 0, minute || 0, 0, 0);

      const diffMinutes = Math.floor((classTime.getTime() - currentTime.getTime()) / 60000);
      if (diffMinutes <= 0) {
          return { trend: 'Starting now', urgent: true };
      }

      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;
      const eta = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

      return {
          trend: `In ${eta}`,
          urgent: diffMinutes < 120
      };
  }, [nextClass, currentTime]);

  // 5. Finance: Net Balance & Assets
  const financeSummary = useMemo(() => getFinanceSummary(data), [data]);
  const netBalance = financeSummary.cashBalance;
  const totalAssets = financeSummary.assetValue;

  // 6. Recent Activity
  const recentActivity = useMemo(() => {
      return [...completedTasks].reverse().slice(0, 10);
  }, [completedTasks]);

    const todaysSchedule = useMemo(() => getTodaysSchedule(data.schedule, currentTime), [data.schedule, currentTime]);

  // 6c. Recent Transactions
  const recentTransactions = useMemo(() => {
      return getRecentTransactions(data.transactions, 10);
  }, [data.transactions]);

  const weeklyData = useMemo(() => getWeeklyCompletionSeries(data, currentTime), [data, currentTime]);
  const weeklyTrend = useMemo(() => getWeeklyCompletionDelta(data, currentTime), [data, currentTime]);

  // 7. Category Stats
        const categoryStats = useMemo(() => getPendingCategoryDistribution(data, currentTime), [data, currentTime]);

    const completionRate = useMemo(() => getCompletionRate(data), [data]);

  // --- HANDLERS ---
  const handleTaskComplete = (taskId: string) => {
      setCompletingIds(prev => new Set(prev).add(taskId));
      playSound('success');
      
      // Animation Delay
      setTimeout(() => {
          onUpdateTask(taskId, true);
          setCompletingIds(prev => {
              const next = new Set(prev);
              next.delete(taskId);
              return next;
          });
      }, 500);
  };

  const handleQuickAddTask = () => {
      const cleanedTitle = quickTaskTitle.trim();
      if (!cleanedTitle) return;

      onAddTask(cleanedTitle, 'medium', 'personal');
      setQuickTaskTitle('');
      playSound('success');
  };

  return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
      
      <ZenMode isOpen={zenOpen} onClose={() => setZenOpen(false)} />
      <AlarmManager 
        isOpen={alarmOpen} 
        onClose={() => setAlarmOpen(false)} 
        alarms={data.alarms || []} 
        settings={data.alarmSettings} 
        onSaveAlarms={onSaveAlarms} 
        onSaveSettings={onSaveAlarmSettings} 
      />

      <header className="flex-none flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 md:gap-6 mb-5 md:mb-6">
        <div>
            <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                    Mission Control
                </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Hello, {data.user.name.split(' ')[0]}
            </h1>
            <p className="text-xs text-slate-500 mt-1">Tap once to complete tasks, long actions live in Advanced Task.</p>
        </div>
        
        <div className="flex items-center gap-4 md:gap-6 w-full sm:w-auto justify-between sm:justify-end">
            <div className="text-right">
                <p className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight leading-none">
                    {timeString}
                </p>
                <p className="text-[10px] md:text-xs font-bold text-indigo-500 uppercase tracking-widest mt-1.5">
                    {dateString}
                </p>
            </div>
            <div className="flex gap-3">
                <button onClick={() => setAlarmOpen(true)} className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-indigo-500 hover:text-indigo-500 text-slate-400 transition-all shadow-sm relative active:scale-95">
                    <Bell size={20} />
                    {data.alarms?.some(a => a.active) && <span className="absolute top-3 right-3 w-2 h-2 bg-rose-500 rounded-full border-2 border-white dark:border-slate-800 animate-pulse"></span>}
                </button>
                <button onClick={() => window.location.reload()} className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-emerald-500 hover:text-emerald-500 text-slate-400 transition-all shadow-sm active:scale-95">
                    <RefreshCw size={20} />
                </button>
            </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-12 gap-4 md:gap-5">
        <div className="col-span-12 xl:col-span-8 flex flex-col gap-4 md:gap-5 h-full">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 flex-none">
                <MetricCard 
                    title="Pending Tasks" 
                    value={pendingItems.length} 
                    icon={<Target size={18} />} 
                    trend={`${completionRate}% done`} 
                    color="indigo" 
                />
                <MetricCard 
                    title="Next Class" 
                    value={nextClass ? nextClass.time : '--:--'} 
                    icon={<Clock size={18} />} 
                    trend={nextClassStatus.trend}
                    color={nextClassStatus.urgent ? 'rose' : nextClass ? 'violet' : 'slate'} 
                />
                <MetricCard 
                    title="Net Balance" 
                    value={new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(netBalance)} 
                    icon={<Activity size={18} />} 
                    trend={totalAssets > 0 ? `+ ${new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalAssets)} Assets` : "No Assets"} 
                    color={netBalance >= 0 ? "emerald" : "orange"} 
                />
                <MetricCard 
                    title="Streak" 
                    value={`${data.user.streak}d`} 
                    icon={<Flame size={18} />} 
                    trend={data.user.streak > 0 ? "Burning" : "Inactive"} 
                    color={data.user.streak > 0 ? "orange" : "slate"} 
                />
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 2xl:grid-cols-2 gap-4 md:gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col">
                    <div className="flex justify-between items-center mb-4 flex-none">
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-white">Velocity</h3>
                            <p className="text-xs text-slate-500">Weekly completion rate</p>
                        </div>
                        <div className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide flex items-center gap-1 ${weeklyTrend.direction === 'up' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' : weeklyTrend.direction === 'down' ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'}`}>
                            {weeklyTrend.direction === 'flat' ? <Circle size={8} className="fill-current" /> : <TrendingUp size={10} className={weeklyTrend.direction === 'down' ? 'rotate-180' : ''} />}
                            <span>{weeklyTrend.label}</span>
                        </div>
                    </div>
                    
                    <div className="flex-1 flex items-end justify-between gap-3 min-h-0">
                        {weeklyData.every(d => d.val === 0) ? (
                             <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 opacity-50">
                                <Activity size={32} className="mb-2" />
                                <span className="text-xs font-bold">NO DATA YET</span>
                                <span className="text-[10px]">Complete tasks to see velocity</span>
                             </div>
                        ) : (
                            weeklyData.map((d, i) => (
                                <div key={i} className="flex flex-col items-center gap-2 flex-1 h-full justify-end group">
                                    <div className="w-full relative flex-1 flex items-end">
                                        <div 
                                            className={`w-full rounded-lg transition-all duration-700 ${d.active ? 'bg-indigo-500' : 'bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-200 dark:group-hover:bg-slate-700'}`} 
                                            style={{ height: `${d.val || 5}%` }}
                                        ></div>
                                    </div>
                                    <span className={`text-[10px] font-bold uppercase ${d.active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>{d.day}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col">
                    <div className="flex justify-between items-center mb-4 flex-none">
                        <div>
                            <h3 className="font-bold text-slate-900 dark:text-white">Load Distribution</h3>
                            <p className="text-xs text-slate-500">Pending tasks and routines by category</p>
                        </div>
                        <PieChart size={18} className="text-slate-400"/>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 min-h-0 pr-1">
                        {pendingItems.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50">
                                <CheckCircle2 size={32} className="mb-2"/>
                                <span className="text-xs font-bold">ALL CLEAR</span>
                                <span className="text-[10px]">No active distribution</span>
                            </div>
                        ) : categoryStats.map((stat) => (
                            <div key={stat.name} className="group">
                                <div className="flex justify-between text-xs font-bold mb-1.5">
                                    <span className="text-slate-600 dark:text-slate-300">{getTaskCategoryLabel(stat.name)}</span>
                                    <span className="text-slate-400">{stat.count}</span>
                                </div>
                                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                        className={`h-full rounded-full ${
                                            stat.name === 'academic' ? 'bg-blue-500' :
                                            stat.name === 'business' ? 'bg-pink-500' :
                                            stat.name === 'health' ? 'bg-emerald-500' : 'bg-slate-500'
                                        }`} 
                                        style={{ width: `${stat.percentage}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>

        <div className="col-span-12 xl:col-span-4 flex flex-col gap-4 md:gap-5 h-full">
            <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl p-6 text-white shadow-lg shadow-indigo-500/20 relative overflow-hidden flex-none">
                <Sparkles className="absolute top-4 right-4 text-white/20" size={32} />
                <div className="relative z-10">
                    <p className="text-sm font-medium leading-relaxed opacity-95">
                        "{quote || 'System initialized. Ready for input.'}"
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-indigo-200 text-[10px] font-bold uppercase tracking-wider">
                        <div className="w-4 h-0.5 bg-indigo-300"></div> Daily Protocol
                    </div>
                </div>
            </div>

            {/* TASK / HISTORY WIDGET */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex-1 flex flex-col min-h-0 relative overflow-hidden">
                <div className="flex gap-4 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4 flex-none z-10 overflow-x-auto hide-scrollbar">
                    <button
                        onClick={() => { playSound('click'); setListTab('pending'); }}
                        className={`text-xs font-bold uppercase tracking-wider pb-3 -mb-3.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${listTab === 'pending' ? 'text-indigo-600 dark:text-indigo-400 border-indigo-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                    >
                        <Target size={14} /> All Pending
                    </button>
                    <button 
                        onClick={() => { playSound('click'); setListTab('priority'); }} 
                        className={`text-xs font-bold uppercase tracking-wider pb-3 -mb-3.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${listTab === 'priority' ? 'text-indigo-600 dark:text-indigo-400 border-indigo-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                    >
                        <ListTodo size={14} /> Priority
                    </button>
                    <button 
                        onClick={() => { playSound('click'); setListTab('schedule'); }} 
                        className={`text-xs font-bold uppercase tracking-wider pb-3 -mb-3.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${listTab === 'schedule' ? 'text-violet-600 dark:text-violet-400 border-violet-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                    >
                        <Clock size={14} /> Schedule
                    </button>
                    <button 
                        onClick={() => { playSound('click'); setListTab('finance'); }} 
                        className={`text-xs font-bold uppercase tracking-wider pb-3 -mb-3.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${listTab === 'finance' ? 'text-orange-600 dark:text-orange-400 border-orange-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                    >
                        <Activity size={14} /> Finance
                    </button>
                    <button 
                        onClick={() => { playSound('click'); setListTab('history'); }} 
                        className={`text-xs font-bold uppercase tracking-wider pb-3 -mb-3.5 border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${listTab === 'history' ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                    >
                        <History size={14} /> Log
                    </button>
                </div>

                {(listTab === 'pending' || listTab === 'priority') && (
                    <div className="mb-4 p-3 rounded-xl border border-indigo-100 dark:border-indigo-500/20 bg-indigo-50/70 dark:bg-indigo-500/5 z-10">
                        <div className="flex items-center gap-2">
                            <input
                                value={quickTaskTitle}
                                onChange={(e) => setQuickTaskTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleQuickAddTask();
                                }}
                                placeholder="Quick capture: add a task..."
                                className="flex-1 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-indigo-100 dark:border-slate-700 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                            />
                            <button
                                onClick={handleQuickAddTask}
                                disabled={!quickTaskTitle.trim()}
                                className="px-3 py-2 rounded-lg text-[11px] font-bold uppercase tracking-wide bg-indigo-600 text-white hover:bg-indigo-500 disabled:bg-indigo-300 dark:disabled:bg-indigo-900/40 disabled:cursor-not-allowed transition-colors"
                            >
                                Add
                            </button>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                            <button
                                onClick={() => onOpenCommand('task')}
                                className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 hover:opacity-80"
                            >
                                Advanced Task
                            </button>
                            <span className="text-slate-300 dark:text-slate-600">•</span>
                            <button
                                onClick={() => onOpenCommand('transaction')}
                                className="text-[10px] font-bold uppercase tracking-wide text-orange-600 dark:text-orange-400 hover:opacity-80"
                            >
                                Add Expense
                            </button>
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3 relative z-10">
                    {/* ALL PENDING TAB */}
                    {listTab === 'pending' && (
                        pendingItems.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-4 opacity-60">
                                <CheckCircle2 size={24} className="mb-2 text-emerald-500" />
                                <p className="text-xs font-bold">ALL CLEAR</p>
                                <p className="text-[10px]">No pending tasks or routines.</p>
                            </div>
                        ) : (
                            pendingItems.map((task) => {
                                const isCompleting = completingIds.has(task.id);
                                const canComplete = task.type !== 'routine' || Boolean(task.scheduledToday);
                                return (
                                    <div
                                        key={task.id}
                                        onClick={() => {
                                            if (!canComplete) return;
                                            handleTaskComplete(task.id);
                                        }}
                                        className={`flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 hover:border-indigo-200 dark:hover:border-indigo-500/30 group transition-all duration-500 ease-out transform ${canComplete ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'} ${isCompleting ? 'opacity-0 translate-x-full scale-95' : 'opacity-100 hover:scale-[1.02]'}`}
                                    >
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${isCompleting ? 'bg-emerald-500 border-emerald-500' : 'border-indigo-200 dark:border-slate-600 group-hover:border-indigo-500'}`}>
                                            {isCompleting && <Check size={12} className="text-white" strokeWidth={3} />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-xs font-bold text-slate-800 dark:text-slate-200 truncate ${isCompleting ? 'line-through text-slate-400' : ''}`}>
                                                {task.title}
                                            </p>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                                {getTaskCategoryLabel(task.category)} • {task.type === 'routine' ? (task.scheduledToday ? 'routine-today' : 'routine-off') : 'task'}
                                            </p>
                                        </div>
                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                            <div className={`w-1.5 h-1.5 rounded-full shadow-sm ${task.type === 'routine' ? 'bg-indigo-500' : 'bg-rose-500 animate-pulse'}`}></div>
                                        </div>
                                    </div>
                                );
                            })
                        )
                    )}

                    {/* PRIORITY TAB */}
                    {listTab === 'priority' && (
                        highPriorityTasks.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-4 opacity-60">
                                <CheckCircle2 size={24} className="mb-2 text-emerald-500" />
                                <p className="text-xs font-bold">ALL CLEAR</p>
                                <p className="text-[10px]">No urgent items pending.</p>
                            </div>
                        ) : (
                            highPriorityTasks.map((task) => {
                                const isCompleting = completingIds.has(task.id);
                                const canComplete = task.type !== 'routine' || Boolean(task.scheduledToday);
                                return (
                                    <div 
                                        key={task.id} 
                                        onClick={() => {
                                            if (!canComplete) return;
                                            handleTaskComplete(task.id);
                                        }}
                                        className={`flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 hover:border-indigo-200 dark:hover:border-indigo-500/30 group transition-all duration-500 ease-out transform ${canComplete ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'} ${isCompleting ? 'opacity-0 translate-x-full scale-95' : 'opacity-100 hover:scale-[1.02]'}`}
                                    >
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${isCompleting ? 'bg-emerald-500 border-emerald-500' : 'border-indigo-200 dark:border-slate-600 group-hover:border-indigo-500'}`}>
                                            {isCompleting && <Check size={12} className="text-white" strokeWidth={3} />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-xs font-bold text-slate-800 dark:text-slate-200 truncate ${isCompleting ? 'line-through text-slate-400' : ''}`}>
                                                {task.title}
                                            </p>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                                                {getTaskCategoryLabel(task.category)} • {task.type === 'routine' ? (task.scheduledToday ? 'routine-today' : 'routine-off') : 'task'}
                                            </p>
                                        </div>
                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-sm animate-pulse"></div>
                                        </div>
                                    </div>
                                );
                            })
                        )
                    )}

                    {/* HISTORY TAB */}
                    {listTab === 'history' && (
                        recentActivity.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-4 opacity-60">
                                <Clock size={24} className="mb-2" />
                                <p className="text-xs font-bold">NO HISTORY</p>
                                <p className="text-[10px]">Completed tasks appear here</p>
                            </div>
                        ) : (
                            recentActivity.map((task, i) => (
                                <div key={task.id} className="flex gap-3 group items-start animate-in fade-in slide-in-from-left-2 duration-300" style={{ animationDelay: `${i * 50}ms` }}>
                                    <div className="flex flex-col items-center mt-1">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm z-10"></div>
                                        {i !== recentActivity.length - 1 && <div className="w-px h-full bg-slate-100 dark:bg-slate-800 my-1"></div>}
                                    </div>
                                    <div className="pb-2 min-w-0">
                                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300 line-clamp-1 group-hover:text-indigo-500 transition-colors">
                                            {task.title}
                                        </p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider">
                                                {getTaskCategoryLabel(task.category)}
                                            </span>
                                            <span className="text-[9px] text-emerald-500 font-medium">
                                                Completed
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )
                    )}

                    {/* SCHEDULE TAB */}
                    {listTab === 'schedule' && (
                        todaysSchedule.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-4 opacity-60">
                                <Clock size={24} className="mb-2 text-violet-500" />
                                <p className="text-xs font-bold">FREE DAY</p>
                                <p className="text-[10px]">No classes scheduled for today.</p>
                            </div>
                        ) : (
                            todaysSchedule.map((item, i) => (
                                <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
                                    <div className="w-10 h-10 rounded-lg bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 flex flex-col items-center justify-center flex-none">
                                        <span className="text-[10px] font-black">{item.time.split(':')[0]}</span>
                                        <span className="text-[8px] font-bold opacity-70">{item.time.split(':')[1]}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{item.name}</p>
                                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{item.room} • {item.type}</p>
                                    </div>
                                </div>
                            ))
                        )
                    )}

                    {/* FINANCE TAB */}
                    {listTab === 'finance' && (
                        recentTransactions.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-4 opacity-60">
                                <Activity size={24} className="mb-2 text-orange-500" />
                                <p className="text-xs font-bold">NO TRANSACTIONS</p>
                                <p className="text-[10px]">Your recent financial activity will appear here.</p>
                            </div>
                        ) : (
                            recentTransactions.map((tx, i) => (
                                <div key={tx.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-none ${tx.type === 'income' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'}`}>
                                            {tx.type === 'income' ? <Plus size={14} /> : <div className="w-3 h-0.5 bg-current rounded-full"></div>}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{tx.title}</p>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{tx.category}</p>
                                        </div>
                                    </div>
                                    <div className={`text-xs font-black whitespace-nowrap pl-2 ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                        {tx.type === 'income' ? '+' : '-'}{new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(tx.amount)}
                                    </div>
                                </div>
                            ))
                        )
                    )}
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex-none">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button 
                        onClick={() => onOpenCommand('task')} 
                        className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-all flex items-center justify-center gap-2 active:scale-95"
                    >
                        <Plus size={16} strokeWidth={3} /> <span className="text-xs font-bold">Task</span>
                    </button>
                    <button
                        onClick={() => onOpenCommand('transaction')}
                        className="p-3 rounded-xl bg-orange-50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-500/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-900/30 transition-all flex items-center justify-center gap-2 active:scale-95"
                    >
                        <Activity size={16} /> <span className="text-xs font-bold">Expense</span>
                    </button>
                    <button 
                        onClick={() => setZenOpen(true)} 
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all flex items-center justify-center gap-2 active:scale-95"
                    >
                        <Layout size={16} /> <span className="text-xs font-bold">Zen</span>
                    </button>
                </div>
                <button 
                    onClick={() => onNavigate('daily')} 
                    className="w-full mt-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-bold hover:text-indigo-500 hover:border-indigo-200 transition-all flex items-center justify-center gap-1 active:scale-95"
                >
                    View Schedule <ArrowRight size={12} />
                </button>
            </div>
        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ title, value, icon, trend, color }: any) => {
    const colorMap: any = {
        indigo: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400',
        orange: 'text-orange-600 bg-orange-50 dark:bg-orange-500/10 dark:text-orange-400',
        emerald: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400',
        rose: 'text-rose-600 bg-rose-50 dark:bg-rose-500/10 dark:text-rose-400',
        violet: 'text-violet-600 bg-violet-50 dark:bg-violet-500/10 dark:text-violet-400',
        slate: 'text-slate-500 bg-slate-50 dark:bg-slate-800 dark:text-slate-400'
    };

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-600 transition-all cursor-default h-28 min-h-[112px]">
            <div className="flex justify-between items-start">
                <div className={`p-2 rounded-lg ${colorMap[color]}`}>{icon}</div>
                <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
                    <TrendingUp size={10} /> {trend}
                </div>
            </div>
            <div>
                <h4 className="text-lg md:text-xl font-black text-slate-900 dark:text-white truncate">{value}</h4>
                <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">{title}</p>
            </div>
        </div>
    );
};

export default Dashboard;
