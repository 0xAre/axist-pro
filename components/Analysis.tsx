import React, { useMemo } from 'react';
import { AppData, LifeBalance } from '../types';
import { getCompletedActionableTasks, getConsistencyHeatmapData, getTaskCategoryLabel, TASK_CATEGORY_ORDER } from '../selectors/tasks';
import { 
    Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip 
} from 'recharts';
import { 
    Zap, Grid, Activity, Layers, Trophy, TrendingUp, 
    Calendar, Award, Star, Target, Shield 
} from 'lucide-react';

interface Props {
  data: AppData;
}

const Analysis: React.FC<Props> = ({ data }) => {

  // --- 1. DATA PREPARATION FOR RADAR CHART ---
  const balanceData = useMemo(() => {
      if (!data.user.balance) return [];
            return TASK_CATEGORY_ORDER.map((key) => ({
                subject: getTaskCategoryLabel(key),
                A: data.user.balance[key as keyof LifeBalance] || 0,
        fullMark: 100,
      }));
  }, [data.user.balance]);

  // --- 2. DATA PREPARATION FOR HEATMAP (REAL CALCULATION) ---
  const heatmapData = useMemo(() => {
      return getConsistencyHeatmapData(data, 60, new Date());
  }, [data.tasks]);

  // --- 3. STATS CALCULATION ---
  const totalTasksCompleted = useMemo(() => getCompletedActionableTasks(data).length, [data]);
  const nextLevelXp = (Math.floor(data.user.xp / 1000) + 1) * 1000;
  const progressPercent = ((data.user.xp % 1000) / 1000) * 100;

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-700">
      
      {/* HEADER */}
      <header className="flex-none mb-6">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-sm">
                <Activity size={24} className="text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Analysis
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    Review balance, progress, and long-term consistency
                </p>
            </div>
        </div>
      </header>

      {/* MAIN CONTENT GRID */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2">
          <div className="grid grid-cols-12 gap-6">

            {/* A. HERO CARD: LEVEL & RANK (Full Width or 8 Cols) */}
            <div className="col-span-12 lg:col-span-8 relative overflow-hidden rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="absolute top-0 right-0 w-52 h-52 bg-gradient-to-bl from-indigo-500/10 to-transparent rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                
                <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-8">
                    {/* Avatar / Rank Icon */}
                    <div className="flex-none">
                        <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 p-[3px] shadow-sm">
                            <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden relative">
                                <img 
                                    src={`https://api.dicebear.com/7.x/${data.user.avatarCollection}/svg?seed=${data.user.avatar}`} 
                                    alt="Avatar" 
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-indigo-500/10 mix-blend-overlay"></div>
                            </div>
                        </div>
                        <div className="mt-[-12px] relative z-20 flex justify-center">
                            <span className="px-3 py-1 bg-slate-900 text-white text-[10px] font-semibold uppercase tracking-wide border border-indigo-500/40 rounded-full shadow-sm">
                                Lvl {data.user.level}
                            </span>
                        </div>
                    </div>

                    {/* Stats Info */}
                    <div className="flex-1 w-full text-center md:text-left">
                        <h2 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-1">{data.user.name}</h2>
                        <p className="text-indigo-500 font-semibold text-sm mb-6 flex items-center justify-center md:justify-start gap-2">
                            <Shield size={14} /> Rank: {data.user.rank}
                        </p>

                        {/* XP Progress Bar */}
                        <div className="space-y-2 mb-6">
                            <div className="flex justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <span>XP Progress</span>
                                <span>{data.user.xp} / {nextLevelXp} XP</span>
                            </div>
                            <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
                                <div 
                                    className="h-full bg-indigo-500 relative transition-all duration-1000 ease-out"
                                    style={{ width: `${progressPercent}%` }}
                                >
                                    <div className="absolute inset-0 bg-white/20"></div>
                                </div>
                            </div>
                            <p className="text-[10px] text-slate-400 text-right italic">
                                {nextLevelXp - data.user.xp} XP to next level
                            </p>
                        </div>

                        {/* Mini Stats Grid */}
                        <div className="grid grid-cols-3 gap-4">
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                <p className="text-[10px] text-slate-400 font-semibold uppercase mb-1">Streak</p>
                                <p className="text-xl font-semibold text-orange-500 flex items-center gap-1">
                                    <Zap size={16} fill="currentColor" /> {data.user.streak}
                                </p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                <p className="text-[10px] text-slate-400 font-semibold uppercase mb-1">Completed</p>
                                <p className="text-xl font-semibold text-emerald-500 flex items-center gap-1">
                                    <Target size={16} /> {totalTasksCompleted}
                                </p>
                            </div>
                            <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                <p className="text-[10px] text-slate-400 font-semibold uppercase mb-1">Focus</p>
                                <p className="text-xl font-semibold text-blue-500 flex items-center gap-1 capitalize">
                                    <Star size={16} /> {data.user.primaryFocus || 'General'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* B. RADAR CHART (4 Cols) */}
            <div className="col-span-12 lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col">
                <div className="flex items-center gap-3 mb-2">
                    <Activity size={20} className="text-rose-500" />
                    <h3 className="font-semibold text-slate-900 dark:text-white">Life Balance</h3>
                </div>
                <div className="flex-1 min-h-[250px] relative">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={balanceData}>
                            <PolarGrid stroke="#94a3b8" strokeOpacity={0.15} />
                            <PolarAngleAxis 
                                dataKey="subject" 
                                tick={{ fill: '#64748b', fontSize: 10, fontWeight: 'bold' }} 
                            />
                            <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                            <Radar
                                name="Balance"
                                dataKey="A"
                                stroke="#6366f1"
                                strokeWidth={2}
                                fill="#6366f1"
                                fillOpacity={0.4}
                            />
                            <Tooltip 
                                contentStyle={{ borderRadius: '12px', border: 'none', background: '#1e293b', color: '#fff', fontSize: '12px' }}
                                itemStyle={{ color: '#818cf8' }}
                            />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
                <div className="text-center">
                    <p className="text-[10px] text-slate-400 italic">Based on completed tasks per category</p>
                </div>
            </div>

            {/* C. CONSISTENCY HEATMAP (12 Cols) */}
            <div className="col-span-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <Grid size={20} className="text-emerald-500" />
                        <div>
                            <h3 className="font-semibold text-slate-900 dark:text-white">Consistency Grid</h3>
                            <p className="text-xs text-slate-500 font-medium">Activity heatmap (Last 60 days)</p>
                        </div>
                    </div>
                    <div className="flex gap-1 text-[10px] text-slate-400 items-center">
                        <span>Less</span>
                        <div className="w-3 h-3 rounded bg-slate-100 dark:bg-slate-800"></div>
                        <div className="w-3 h-3 rounded bg-emerald-500/30"></div>
                        <div className="w-3 h-3 rounded bg-emerald-500/60"></div>
                        <div className="w-3 h-3 rounded bg-emerald-500"></div>
                        <span>More</span>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                    {heatmapData.map((day, i) => {
                        // Color logic
                        let bgClass = 'bg-slate-100 dark:bg-slate-800';
                        if (day.intensity === 1) bgClass = 'bg-emerald-500/30 dark:bg-emerald-900/40';
                        if (day.intensity === 2) bgClass = 'bg-emerald-500/60 dark:bg-emerald-700/60';
                        if (day.intensity === 3) bgClass = 'bg-emerald-500 dark:bg-emerald-600';
                        if (day.intensity === 4) bgClass = 'bg-emerald-600 dark:bg-emerald-500 shadow-lg shadow-emerald-500/30';

                        return (
                            <div 
                                key={i} 
                                className={`w-4 h-4 md:w-5 md:h-5 rounded-md transition-all hover:scale-125 hover:z-10 cursor-pointer group relative ${bgClass}`}
                            >
                                {/* Tooltip */}
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-20">
                                    {day.date}: {day.count} tasks
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* D. ACHIEVEMENTS / HIGHLIGHTS (12 Cols) */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-amber-100 dark:bg-amber-900/20 rounded-xl">
                            <Trophy size={24} className="text-yellow-300" fill="currentColor" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg text-slate-900 dark:text-white">Top Performer</h3>
                            <p className="text-slate-500 text-xs font-medium">Badge Progress</p>
                        </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        You've maintained a consistency streak of over 7 days! Keep the momentum going to unlock the "Master Strategist" badge.
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/20 rounded-xl">
                            <Award size={24} className="text-slate-400" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-lg text-slate-900 dark:text-white">Next Milestone</h3>
                            <p className="text-slate-500 text-xs font-medium">Level 3 Progress</p>
                        </div>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden mb-2">
                        <div className="bg-emerald-500 h-full w-[75%]"></div>
                    </div>
                    <p className="text-xs text-right text-slate-500 dark:text-slate-400">75% Completed</p>
                </div>
            </div>

          </div>
      </div>
    </div>
  );
};

export default Analysis;