
import React, { useState, useMemo } from 'react';
import { AppData, GeneratedActivity } from '../types';
import { playSound } from '../services/sound';
import { generateRoutinePlan } from '../services/gemini';
import { getIsoDate } from '../selectors/date';
import {
    TASK_CATEGORY_ORDER,
    getTaskCategoryLabel,
    getActiveActionableTasks,
    getCompletedActionableTasks,
    getDailyProgressSummary,
    getRoutineTasks,
    isRoutineCompletedOnDate,
    isRoutineScheduledOnDate,
    normalizeTaskCategory,
} from '../selectors/tasks';
import { 
  Flame, CalendarCheck, Bot, CheckCircle2, List, Grid, Plus, Target, Briefcase, 
  GraduationCap, Heart, Sparkles, DollarSign, Layout, Circle, Repeat, Trash2, 
  LayoutDashboard, Filter, Sparkles as SparklesIcon, X, Loader2, Check, Lock, CalendarOff,
  ArrowRight, MoreHorizontal
} from 'lucide-react';

interface Props {
  data: AppData;
  onUpdateTask: (id: string, status: boolean) => void;
  onToggleRoutine: (id: string) => void;
  onDeleteRoutine: (id: string) => void;
    onOpenCommand: (mode?: 'task' | 'routine') => void;
  onAdd?: (type: string, data: any) => void;
}

const Daily: React.FC<Props> = ({ data, onUpdateTask, onToggleRoutine, onDeleteRoutine, onOpenCommand, onAdd }) => {
  const [viewMode, setViewMode] = useState<'list' | 'matrix'>('list');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  // AI Modal State
  const [isAIModalOpen, setAIModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedRoutine, setGeneratedRoutine] = useState<GeneratedActivity[] | null>(null);
  const [selectedAIItems, setSelectedAIItems] = useState<number[]>([]);
  const [genCount, setGenCount] = useState(0); 
  const [addProgress, setAddProgress] = useState<{ current: number, total: number } | null>(null);

  const toggleTask = (id: string, status: boolean) => {
    if (status) playSound('success'); else playSound('click');
    onUpdateTask(id, status);
  };

  const handleRoutineClick = (id: string, isScheduled: boolean) => { 
      if (!isScheduled) return;
      onToggleRoutine(id); 
  };

  // --- LOGIC: Total Unification ---
  // Null-safe: guard `!data` baru boleh return SETELAH semua hooks (Rules of Hooks)
  const now = new Date();
  const todayISO = getIsoDate(now);
  const activeTasks = data ? getActiveActionableTasks(data) : [];
  const completedTasks = data ? getCompletedActionableTasks(data) : [];
  const routines = data ? getRoutineTasks(data) : [];
  const progressSummary = data ? getDailyProgressSummary(data, now) : null;
  const todaysScheduledRoutines = progressSummary ? progressSummary.scheduledRoutines : [];
  const progress = progressSummary ? progressSummary.progress : 0;

  // 4. UNIFIED LIST GENERATION
  const unifiedList = useMemo(() => {
      let list = [];
      
      routines.forEach(r => {
          const isDone = isRoutineCompletedOnDate(r, now);
          const isScheduledToday = isRoutineScheduledOnDate(r, now);
          
          // Logic to show all routines or only scheduled ones? 
          // Showing all lets user see "what's off today", but sort scheduled first.
          const sortWeight = isDone ? 99 : (isScheduledToday ? 1 : 50);

          list.push({
              type: 'routine', 
              id: r.id, 
              originalData: r, 
              title: r.title, 
              completed: isDone, 
              category: r.category,
              priorityLabel: 'routine', 
              sortWeight: sortWeight,
              isScheduledToday: isScheduledToday || false
          });
      });
      
      activeTasks.forEach(t => {
          const weightMap = { high: 2, medium: 3, low: 4 };
          // @ts-ignore
          const pWeight = weightMap[t.priority] || 3;
          list.push({
              type: 'task', 
              id: t.id, 
              originalData: t, 
              title: t.title, 
              completed: t.completed, 
              category: t.category,
              priorityLabel: t.priority, 
              sortWeight: t.completed ? 100 : pWeight,
              isScheduledToday: true
          });
      });

      completedTasks.forEach(t => {
          list.push({
              type: 'task',
              id: t.id,
              originalData: t,
              title: t.title,
              completed: true,
              category: t.category,
              priorityLabel: t.priority,
              sortWeight: 100,
              isScheduledToday: true
          });
      });

      if (activeCategory !== 'all') {
          list = list.filter(item => item.category === activeCategory);
      }

      return list.sort((a, b) => a.sortWeight - b.sortWeight);

  }, [activeCategory, activeTasks, completedTasks, now, routines]);

  const getCategoryIcon = (cat: string) => {
      switch(cat) {
          case 'academic': return <GraduationCap size={16} />;
          case 'business': return <Briefcase size={16} />;
          case 'health': return <Heart size={16} />;
          case 'financial': return <DollarSign size={16} />;
          case 'spiritual': return <Sparkles size={16} />;
          default: return <Target size={16} />;
      }
  };

    const categories = useMemo(() => ['all', ...TASK_CATEGORY_ORDER], []);

  // Defensive check — diletakkan setelah semua hooks agar tidak melanggar Rules of Hooks
  if (!data) return null;

  // AI Logic Handlers
  const handleGenerate = async () => {
      if (!aiPrompt || aiPrompt.length < 5) return;
      if (genCount >= 5) { alert("Limit reached."); return; }
      setIsGenerating(true);
      playSound('click');
      const routine = await generateRoutinePlan(aiPrompt);
      setIsGenerating(false);
      if (routine) {
          setGeneratedRoutine(routine);
          setSelectedAIItems(routine.map((_, i) => i));
          setGenCount(prev => prev + 1);
          playSound('success');
      }
  };

  const handleAddRoutine = async () => {
      if (!generatedRoutine || !onAdd) return;
      const itemsToAdd = generatedRoutine.filter((_, index) => selectedAIItems.includes(index));
      if (itemsToAdd.length === 0) return;
      setAddProgress({ current: 0, total: itemsToAdd.length });
      playSound('click');
      let addedCount = 0;
      for (const item of itemsToAdd) {
          try {
              // FIX: Add as 'routine' type with daily frequency so it shows up in daily view correctly
              onAdd('routine', {
                  title: item.title,
                  category: normalizeTaskCategory(item.category),
                  priority: 'medium',
                  frequency: 'daily',
                  days: [0, 1, 2, 3, 4, 5, 6] // Enable for all days by default
              });
              addedCount++;
              setAddProgress(prev => prev ? { ...prev, current: addedCount } : { current: addedCount, total: itemsToAdd.length });
              await new Promise(resolve => setTimeout(resolve, 150));
          } catch (error) {}
      }
      playSound('success');
      setTimeout(() => {
          setAIModalOpen(false);
          setGeneratedRoutine(null);
          setAiPrompt('');
          setAddProgress(null);
      }, 500);
  };

  return (
    <div className="h-full flex flex-col md:flex-row gap-6 p-4 md:p-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500 relative">
        {/* AI GENERATOR MODAL */}
        {isAIModalOpen && (
            <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center p-0 md:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="w-full max-w-2xl bg-white dark:bg-[#0B0F19] md:rounded-[2rem] rounded-t-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] relative animate-in slide-in-from-bottom-full duration-300">
                    <div className="p-6 border-b border-slate-200 dark:border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-gradient-to-r dark:from-violet-900/50 dark:to-indigo-900/50 flex justify-between items-start">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <SparklesIcon size={20} className="text-violet-400" fill="currentColor" />
                                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">AI Routine Generator</h2>
                            </div>
                            <p className="text-sm text-slate-400 leading-relaxed max-w-md">Describe your goal. AI will build your schedule.</p>
                        </div>
                        <button onClick={() => setAIModalOpen(false)} className="p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-slate-900 dark:text-white transition-colors"><X size={20} /></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                        {!generatedRoutine ? (
                            <div className="space-y-6">
                                <div>
                                    <textarea 
                                        value={aiPrompt}
                                        onChange={(e) => setAiPrompt(e.target.value)}
                                        placeholder="e.g. I want to learn Python and run a 5k marathon..."
                                        className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl p-4 min-h-[140px] text-slate-900 dark:text-white placeholder:text-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 outline-none resize-y transition-all"
                                    />
                                </div>
                                <button onClick={handleGenerate} disabled={isGenerating || aiPrompt.length < 5} className="w-full h-[52px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl text-slate-900 dark:text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all">
                                    {isGenerating ? <><Loader2 size={18} className="animate-spin" /> Generating...</> : <><SparklesIcon size={18} /> Generate Plan</>}
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {generatedRoutine.map((item, idx) => (
                                    <div key={idx} onClick={() => setSelectedAIItems(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx])} className={`p-4 rounded-xl border flex items-start gap-3 cursor-pointer ${selectedAIItems.includes(idx) ? 'bg-indigo-500/10 border-indigo-500/50' : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/5'}`}>
                                        <div className={`w-5 h-5 rounded border flex items-center justify-center mt-0.5 ${selectedAIItems.includes(idx) ? 'bg-indigo-500 border-indigo-500' : 'border-slate-500'}`}>
                                            {selectedAIItems.includes(idx) && <Check size={14} className="text-slate-900 dark:text-white" strokeWidth={3} />}
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>
                                            <p className="text-xs text-slate-400">{item.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    {generatedRoutine && (
                        <div className="p-4 border-t border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-black/20 flex gap-3 pb-[env(safe-area-inset-bottom)]">
                            <button onClick={() => setGeneratedRoutine(null)} className="px-4 py-3 bg-slate-100 dark:bg-white/5 hover:bg-white/10 text-slate-300 font-bold rounded-lg text-xs">Back</button>
                            <button onClick={handleAddRoutine} disabled={!!addProgress} className="flex-1 py-3 bg-indigo-600 text-slate-900 dark:text-white font-bold rounded-lg text-sm shadow-lg flex items-center justify-center gap-2">
                                {addProgress ? <><Loader2 size={16} className="animate-spin" /> Adding...</> : `Add Selected`}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* LEFT SIDEBAR (Controls & Filters) */}
        <aside className="w-full md:w-64 lg:w-72 flex flex-col gap-4 h-auto md:h-full flex-shrink-0 min-h-0">
            {/* Stats Widget */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col items-center justify-center text-center relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-[40px] pointer-events-none group-hover:bg-indigo-500/20 transition-colors"></div>
                <div className="relative w-24 h-24 mb-4">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <path className="text-slate-100 dark:text-slate-700" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                        <path className="text-indigo-600 dark:text-indigo-400 drop-shadow-md transition-all duration-1000 ease-out" strokeDasharray={`${progress}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-black text-slate-900 dark:text-slate-900 dark:text-white">{progress}%</span>
                    </div>
                </div>
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-900 dark:text-white mb-1">Execution Rate</h3>
                <p className="text-[10px] text-slate-500 font-medium">Daily Completion</p>
            </div>

            {/* AI Action */}
            <button 
                onClick={() => { playSound('click'); setAIModalOpen(true); }}
                className="w-full py-4 bg-gradient-to-r from-violet-600 to-indigo-600 text-slate-900 dark:text-white rounded-2xl font-bold shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all group"
            >
                <SparklesIcon size={18} className="group-hover:animate-pulse" />
                <span>AI Generator</span>
            </button>

            {/* Vertical Filters */}
            <div className="flex-1 overflow-y-auto min-h-0 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-2 custom-scrollbar shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-4 py-3">Filters</p>
                <div className="space-y-1">
                    {categories.map(cat => {
                        const isActive = activeCategory === cat;
                        return (
                            <button 
                                key={cat}
                                onClick={() => { playSound('click'); setActiveCategory(cat); }}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-left group ${isActive ? 'bg-slate-100 dark:bg-slate-700/50 text-indigo-600 dark:text-slate-900 dark:text-white font-bold' : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/30 hover:text-slate-900 dark:hover:text-slate-300'}`}
                            >
                                <span className={isActive ? 'text-indigo-600 dark:text-slate-900 dark:text-white' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-400'}>
                                    {cat === 'all' ? <LayoutDashboard size={16} /> : getCategoryIcon(cat)}
                                </span>
                                <span className="text-xs">{cat === 'all' ? 'All' : getTaskCategoryLabel(cat)}</span>
                                {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-500"></div>}
                            </button>
                        );
                    })}
                </div>
            </div>
        </aside>

        {/* RIGHT MAIN WORKSPACE */}
        <main className="flex-1 bg-slate-100 dark:bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/50 rounded-[2rem] flex flex-col overflow-hidden relative shadow-sm backdrop-blur-sm">
            
            {/* Sticky Header */}
            <header className="px-6 py-5 border-b border-slate-200/50 dark:border-slate-800 flex justify-between items-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-20">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Mission Control</h1>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5 hidden sm:block">
                        {unifiedList.length} Active Items
                    </p>
                </div>
                <div className="flex gap-2">
                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex border border-slate-200 dark:border-slate-700">
                        <button 
                            onClick={() => { playSound('click'); setViewMode('list'); }}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-slate-900 dark:text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <List size={18} />
                        </button>
                        <button 
                            onClick={() => { playSound('click'); setViewMode('matrix'); }}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'matrix' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-slate-900 dark:text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <Grid size={18} />
                        </button>
                    </div>
                    <button 
                        onClick={() => { playSound('click'); onOpenCommand('task'); }} 
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-slate-900 dark:text-white rounded-xl font-bold text-xs shadow-lg active:scale-95 transition-all flex items-center gap-2"
                    >
                        <Plus size={16} /> <span className="hidden sm:inline">Add Task</span>
                    </button>
                </div>
            </header>

            {/* Scrollable Content Area */}
            <div className="flex-1 overflow-hidden relative">
                
                {unifiedList.length === 0 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center opacity-60">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                            <CheckCircle2 size={40} className="text-emerald-500" />
                        </div>
                        <h3 className="text-lg font-black text-slate-900 dark:text-slate-900 dark:text-white">All Clear</h3>
                        <p className="text-sm text-slate-500">No active missions for today.</p>
                    </div>
                )}

                {viewMode === 'list' ? (
                    <div className="h-full overflow-y-auto p-4 md:p-6 custom-scrollbar space-y-2">
                        {unifiedList.map((item) => {
                            const isRoutine = item.type === 'routine';
                            const isHigh = item.priorityLabel === 'high';
                            const isScheduled = item.isScheduledToday;
                            
                            return (
                                <div 
                                    key={`${item.type}-${item.id}`}
                                    className={`group relative flex items-center gap-4 p-3 bg-white dark:bg-slate-800 border transition-all duration-200 rounded-2xl cursor-pointer
                                        ${item.completed ? 'border-slate-100 dark:border-slate-800 opacity-60' : 
                                          !isScheduled ? 'border-dashed border-slate-200 dark:border-slate-800 opacity-60' :
                                          'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-md'}`}
                                >
                                    <button 
                                        onClick={() => isRoutine ? handleRoutineClick(item.id, item.isScheduledToday) : toggleTask(item.id, !item.completed)}
                                        disabled={!isScheduled}
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${
                                            !isScheduled ? 'bg-slate-100 dark:bg-slate-700 text-slate-400' :
                                            item.completed ? 'bg-emerald-500 text-slate-900 dark:text-white' : 
                                            isRoutine ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-500 border border-indigo-200 dark:border-indigo-500/30' :
                                            'bg-white dark:bg-slate-700 border-2 border-slate-200 dark:border-slate-600 text-slate-300 hover:border-indigo-400'
                                        }`}
                                    >
                                        {!isScheduled ? <Lock size={14} /> : item.completed ? <Check size={18} strokeWidth={3} /> : isRoutine ? <Repeat size={16} /> : <Circle size={18} />}
                                    </button>
                                    
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-0.5">
                                            {isRoutine && (
                                                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500">
                                                    Routine
                                                </span>
                                            )}
                                            {isHigh && !item.completed && (
                                                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                                    <Flame size={10} fill="currentColor"/> High
                                                </span>
                                            )}
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide truncate">{getTaskCategoryLabel(item.category)}</span>
                                        </div>
                                        <p className={`text-sm font-bold truncate ${item.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-900 dark:text-white'}`}>{item.title}</p>
                                    </div>

                                    {/* Hover Actions */}
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        {isScheduled && !item.completed && (
                                            <button 
                                                onClick={(e) => { e.stopPropagation(); isRoutine ? onDeleteRoutine(item.id) : onUpdateTask(item.id, true); }} 
                                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                        <button className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors">
                                            <MoreHorizontal size={16} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* MATRIX VIEW */
                    <div className="h-full grid grid-cols-1 md:grid-cols-2 grid-rows-2 gap-4 p-4 md:p-6">
                        <MatrixQuadrant 
                            title="Do First" 
                            bg="bg-rose-50 dark:bg-rose-900/10" 
                            border="border-rose-100 dark:border-rose-900/30"
                            icon={<Flame size={16} className="text-rose-500" />}
                            items={unifiedList.filter(i => !i.completed && i.priorityLabel === 'high' && i.type === 'task')} 
                            onToggle={toggleTask}
                        />
                        <MatrixQuadrant 
                            title="Schedule" 
                            bg="bg-indigo-50 dark:bg-indigo-900/10" 
                            border="border-indigo-100 dark:border-indigo-900/30"
                            icon={<CalendarCheck size={16} className="text-indigo-500" />}
                            items={unifiedList.filter(i => !i.completed && i.priorityLabel === 'medium' && i.type === 'task')} 
                            onToggle={toggleTask}
                        />
                        <MatrixQuadrant 
                            title="Routine" 
                            bg="bg-emerald-50 dark:bg-emerald-900/10" 
                            border="border-emerald-100 dark:border-emerald-900/30"
                            icon={<Repeat size={16} className="text-emerald-500" />}
                            items={unifiedList.filter(i => !i.completed && i.type === 'routine')} 
                            onToggle={(id: string) => {
                                const item = unifiedList.find(x => x.id === id);
                                handleRoutineClick(id, item?.isScheduledToday ?? true);
                            }}
                        />
                        <MatrixQuadrant 
                            title="Completed" 
                            bg="bg-slate-50 dark:bg-slate-800/30" 
                            border="border-slate-100 dark:border-slate-700/50"
                            icon={<CheckCircle2 size={16} className="text-slate-500" />}
                            items={unifiedList.filter(i => i.completed)} 
                            onToggle={(id: string) => {
                                const item = unifiedList.find(x => x.id === id);
                                if(item?.type === 'routine') handleRoutineClick(id, item.isScheduledToday); else toggleTask(id, false);
                            }}
                            isCompleted
                        />
                    </div>
                )}
            </div>
        </main>
    </div>
  );
};

// Helper Component for Matrix Quadrants
const MatrixQuadrant = ({ title, bg, border, icon, items, onToggle, isCompleted }: any) => (
    <div className={`flex flex-col min-h-0 rounded-2xl border-2 ${bg} ${border} overflow-hidden`}>
        <div className={`px-4 py-3 border-b flex justify-between items-center ${border}`}>
            <div className="flex items-center gap-2">
                {icon}
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">{title}</h4>
            </div>
            <span className="text-[10px] font-bold bg-slate-100 dark:bg-white/50 dark:bg-slate-50 dark:bg-black/20 px-2 py-0.5 rounded text-slate-500">{items.length}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
            {items.map((item: any) => (
                <div 
                    key={item.id} 
                    onClick={() => onToggle(item.id)} 
                    className={`p-3 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 cursor-pointer hover:border-indigo-400 transition-colors ${isCompleted ? 'opacity-60' : ''}`}
                >
                    <div className="flex items-start gap-3">
                        <div className={`w-3 h-3 mt-1 rounded-full border-2 ${item.completed ? 'bg-slate-400 border-slate-400' : 'border-indigo-400'}`}></div>
                        <div className="overflow-hidden">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate leading-snug">{item.title}</p>
                            <p className="text-[9px] text-slate-400 font-bold uppercase">{getTaskCategoryLabel(item.category)}</p>
                        </div>
                    </div>
                </div>
            ))}
            {items.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50">
                    <p className="text-[10px] font-bold uppercase">Empty</p>
                </div>
            )}
        </div>
    </div>
);

export default Daily;
