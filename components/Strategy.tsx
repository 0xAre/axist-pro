
import React, { useState, useMemo, useRef } from 'react';
import { AppData, Holiday } from '../types';
import {
    ChevronLeft, ChevronRight, Target, Flag, Crosshair,
    Zap, Sparkles, Loader2, CheckCircle2, AlertTriangle,
    Lightbulb, Send, Calendar as CalendarIcon,
    Briefcase, AlertCircle, CalendarDays, Terminal,
    Activity, Shield, ScanLine, Upload, FileText, Plus, RotateCcw
} from 'lucide-react';
import { playSound } from '../services/sound';
import { ParsedSchedule, parseScheduleDocument, generateStrategicPlan, StrategicItem } from '../services/gemini';
import { getIsoDate } from '../selectors/date';
import {
    getCalendarGrid,
    getPendingTaskSummaryByDate,
    getUpcomingStrategyEvents,
} from '../selectors/strategy';
import { getTaskCategoryLabel } from '../selectors/tasks';

interface Props {
    data: AppData;
    onOpenCommand: (mode: 'task' | 'transaction', initialData?: any) => void;
    onImportSchedule: (parsed: ParsedSchedule) => void;
}

interface SitrepLog {
    wins: string;
    casualties: string;
    intel: string;
    status: 'draft' | 'submitted';
}

const Strategy: React.FC<Props> = ({ data, onOpenCommand, onImportSchedule }) => {
    const [viewDate, setViewDate] = useState(new Date());
    // New Mode: SCAN for AI Document Reading
    const [consoleMode, setConsoleMode] = useState<'SITREP' | 'ARCHITECT' | 'SCAN'>('SITREP');
    
    // AI States
    const [aiPrompt, setAiPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedPlan, setGeneratedPlan] = useState<StrategicItem[] | null>(null);
    const [aiError, setAiError] = useState<string | null>(null);
    const [isScanning, setIsScanning] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [sitrepData, setSitrepData] = useState<SitrepLog>({ wins: '', casualties: '', intel: '', status: 'draft' });

    const daysShort = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const monthNames = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

    // --- LOGIC: DATE & CALENDAR ---
    const changeMonth = (d: number) => {
        playSound('click');
        const newDate = new Date(viewDate);
        newDate.setMonth(newDate.getMonth() + d);
        setViewDate(newDate);
    };

    const calendarGrid = useMemo(() => getCalendarGrid(viewDate), [viewDate]);
    const now = new Date();
    const todayIso = getIsoDate(now);
    const pendingTaskSummaryByDate = useMemo(() => getPendingTaskSummaryByDate(data), [data]);

    const handleDateClick = (dateObj: Date, holiday?: Holiday, existingTasks?: number) => {
        playSound('click');
        const dateStr = getIsoDate(dateObj);
        let contextMsg = "";
        if (holiday) contextMsg = `Holiday: ${holiday.name}`;
        if (existingTasks && existingTasks > 0) contextMsg += (contextMsg ? ' • ' : '') + `${existingTasks} Active Tasks`;

        onOpenCommand('task', {
            date: dateStr,
            context: contextMsg,
            holidayName: holiday?.name
        });
    };

    // --- LOGIC: AI TEXT GENERATION ---
    const handleAiGenerate = async () => {
        if (!aiPrompt || aiPrompt.trim().length < 5) return;
        setIsGenerating(true);
        setAiError(null);
        playSound('click');

        const plan = await generateStrategicPlan(aiPrompt);
        setIsGenerating(false);

        if (plan && plan.length > 0) {
            setGeneratedPlan(plan);
            playSound('success');
        } else {
            setAiError('AI gagal menyusun rencana. Pastikan AI proxy berjalan, lalu coba lagi.');
        }
    };

    const handleAddPlanItem = (item: StrategicItem) => {
        playSound('click');
        onOpenCommand('task', {
            title: item.title,
            date: item.deadline,
            priority: item.priority,
            context: `AI Plan: ${item.type === 'milestone' ? 'Milestone' : 'Task'}`,
        });
    };

    const handleResetPlan = () => {
        setGeneratedPlan(null);
        setAiPrompt('');
        setAiError(null);
    };

    // --- LOGIC: AI DOCUMENT SCANNING ---
    const handleTriggerScan = () => {
        playSound('click');
        fileInputRef.current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsScanning(true);
        playSound('click');

        try {
            const base64Data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = error => reject(error);
            });

            // Call the existing service
            const parsedData = await parseScheduleDocument(base64Data);

            if (parsedData) {
                onImportSchedule(parsedData);
                playSound('success');
                alert(`AI Scan Complete: Imported ${parsedData.classes?.length || 0} classes, ${parsedData.exams?.length || 0} exams.`);
            } else {
                alert("AI could not extract schedule data. Ensure image is clear.");
            }
        } catch (error) {
            console.error("Scanning Error:", error);
            alert("Error reading document.");
        } finally {
            setIsScanning(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSitrepSubmit = () => {
        if (!sitrepData.wins && !sitrepData.casualties) return;
        playSound('success');
        setSitrepData(prev => ({ ...prev, status: 'submitted' }));
        setTimeout(() => {
            setSitrepData({ wins: '', casualties: '', intel: '', status: 'draft' });
            alert("Notes saved successfully.");
        }, 1000);
    };

    // --- LOGIC: UPCOMING INTEL ---
    const upcomingEvents = useMemo(() => getUpcomingStrategyEvents(data, now, 7), [data, todayIso]);

    return (
        <div className="w-full h-full flex flex-col p-6 overflow-x-hidden overflow-y-auto bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">

            {/* Hidden File Input for Scanner */}
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*,.pdf" onChange={handleFileChange} />

            {/* 1. STATUS HEADER (Col 12) */}
            <header className="flex-none flex justify-between items-end gap-6 mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-sm">
                        <Target size={24} className="text-white" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                            Strategy
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">Plan and manage your long-term goals</p>
                    </div>
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={() => onOpenCommand('task', { priority: 'high' })}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-all active:scale-95 shadow-sm flex items-center gap-2"
                    >
                        <Target size={16} /> New Objective
                    </button>
                </div>
            </header>

            {/* MAIN GRID */}
            <div className="flex-1 min-h-0 grid grid-cols-12 gap-5 overflow-hidden pb-1">
                {/* 2. TACTICAL MAP / CALENDAR (Col 8) */}
                <div className="col-span-12 lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 md:p-6 flex flex-col relative overflow-hidden shadow-sm h-full min-h-0 group">
                    
                    {/* Calendar Header */}
                    <div className="flex justify-between items-end mb-4 relative z-10 flex-none">
                        <div>
                            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                                Calendar
                            </p>
                            <h2 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                                {monthNames[viewDate.getMonth()]} <span className="text-slate-500 dark:text-slate-400 font-normal">{viewDate.getFullYear()}</span>
                            </h2>
                        </div>
                        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-700/50">
                            <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all active:scale-95"><ChevronLeft size={18} /></button>
                            <button onClick={() => changeMonth(1)} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all active:scale-95"><ChevronRight size={18} /></button>
                        </div>
                    </div>

                    {/* Days Header */}
                    <div className="grid grid-cols-7 mb-2 flex-none relative z-10 border-b border-slate-200 dark:border-slate-800 pb-2">
                        {daysShort.map((day, i) => (
                            <div key={day} className={`text-center text-xs font-bold tracking-widest py-1 uppercase ${i === 0 ? 'text-rose-500' : 'text-slate-500'}`}>
                                {day}
                            </div>
                        ))}
                    </div>

                    {/* Calendar Grid */}
                    <div className="grid grid-cols-7 gap-1 md:gap-2 flex-1 min-h-0 auto-rows-[minmax(58px,1fr)] relative z-10 overflow-y-auto custom-scrollbar pr-1 pb-1">
                        {calendarGrid.map((cell, idx) => {
                            const dateStr = getIsoDate(cell.date);
                            const isToday = dateStr === todayIso;
                            
                            const holiday = data.holidays?.find(h => h.date === dateStr);
                            const isNational = holiday?.type === 'national';
                            const isCuti = holiday?.type === 'cuti';

                            const daySummary = pendingTaskSummaryByDate[dateStr];
                            const highPriority = daySummary?.hasHighPriority || false;
                            const taskCount = daySummary?.count || 0;

                            return (
                                <div
                                    key={`${idx}-${cell.date}`}
                                    onClick={() => handleDateClick(cell.date, holiday, taskCount)}
                                    className={`
                                    relative rounded-xl p-2 md:p-2.5 flex flex-col items-start justify-start cursor-pointer transition-all duration-200 group/cell border
                                    ${!cell.currentMonth ? 'opacity-20 border-transparent hover:opacity-50' :
                                        isToday ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-200 dark:border-indigo-500/50' :
                                        isNational ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-500/20' :
                                        isCuti ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-500/20' :
                                        'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/50 dark:hover:border-slate-700 hover:border-slate-200'}
                                `}
                            >
                                {/* Date Number */}
                                <span className={`text-xs md:text-sm font-semibold ${isToday ? 'text-indigo-600 dark:text-indigo-400' : isNational ? 'text-rose-500 dark:text-rose-400' : 'text-slate-700 dark:text-slate-400 dark:group-hover/cell:text-white'}`}>
                                    {cell.day}
                                </span>

                                    {/* Indicators Container - Compact Dots */}
                                    <div className="flex gap-1 mt-2 flex-wrap justify-start content-start max-w-full">
                                        {holiday && (
                                            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shadow-sm shadow-rose-500/50"></div>
                                        )}
                                        {taskCount > 0 && !holiday && (
                                            <>
                                                {highPriority && <div className="w-1.5 h-1.5 rounded-full bg-rose-400"></div>}
                                                {!highPriority && <div className="w-1.5 h-1.5 rounded-full bg-indigo-400"></div>}
                                                {taskCount > 1 && <div className="w-1.5 h-1.5 rounded-full bg-slate-500"></div>}
                                                {taskCount > 2 && <div className="w-1.5 h-1.5 rounded-full bg-slate-600"></div>}
                                            </>
                                        )}
                                    </div>

                                    {/* Holiday Label (Hover only) */}
                                    {holiday && (
                                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-full text-center">
                                            <div className="text-[8px] font-bold text-rose-300 opacity-60 truncate px-1 uppercase tracking-tighter hidden md:block">
                                                {holiday.name}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* 3. RIGHT COLUMN: HORIZON & CONSOLE (Col 4) */}
                <div className="col-span-12 lg:col-span-5 flex flex-col gap-5 h-full min-h-0">

                    {/* A. SIGNAL INTEL (HORIZON) */}
                    <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 shadow-sm border border-slate-200 dark:border-slate-800 rounded-2xl p-6 relative overflow-hidden flex flex-col">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-lg">
                                    <CalendarDays size={20} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Upcoming Events</h3>
                                    <p className="text-xs text-slate-500">Holidays & Deadlines</p>
                                </div>
                            </div>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3 pr-2 pl-2">
                            {upcomingEvents.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center opacity-30 text-center">
                                    <Briefcase size={32} className="mb-2 text-slate-500" />
                                    <p className="text-xs font-medium text-slate-500">NO UPCOMING EVENTS</p>
                                </div>
                            ) : (
                                upcomingEvents.map((item) => {
                                    const [y, m, d] = item.date.split('-');
                                    const eventDate = new Date(Number(y), Number(m) - 1, Number(d));
                                    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                                    const diffDays = Math.round((eventDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));
                                    
                                    let typeColor = 'indigo';
                                    if (item.type === 'holiday') typeColor = 'rose';
                                    if (item.type === 'deadline') typeColor = 'amber';

                                    return (
                                        <div key={`${item.type}-${item.id}`} className="group relative pl-4 py-2 border-l-2 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-slate-600 transition-all">
                                            {/* Timestamp Dot */}
                                            <div className={`absolute left-[-5px] top-1/2 -translate-y-1/2 w-2 h-2 rounded-full ring-4 ring-white dark:ring-slate-900 transition-transform group-hover:scale-125 ${
                                                typeColor === 'rose' ? 'bg-rose-500' : typeColor === 'amber' ? 'bg-amber-500' : 'bg-indigo-500'
                                            }`}></div>

                                            <div className="flex justify-between items-center">
                                                <div className="flex-1 min-w-0 pr-2">
                                                    <h4 className={`text-sm font-semibold truncate ${item.type === 'holiday' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-200'} group-hover:text-indigo-600 dark:group-hover:text-white transition-colors`}>{item.title}</h4>
                                                    <p className="text-xs text-slate-500 mt-0.5">{eventDate.toLocaleDateString(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', {day: 'numeric', month: 'short'})} • <span>{item.type === 'objective' ? getTaskCategoryLabel(item.category) : item.category}</span></p>
                                                </div>
                                                <div className="text-right flex-shrink-0">
                                                    <span className={`text-[10px] font-bold uppercase tracking-wider py-1 px-2 rounded-lg ${
                                                        diffDays === 0 ? 'bg-emerald-100/50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                                                    }`}>
                                                        {diffDays === 0 ? 'TODAY' : `T-${diffDays}d`}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* B. COMMAND UPLINK (CONSOLE) */}
                    <div className="flex-1 min-h-0 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-6 relative overflow-hidden flex flex-col">

                        <div className="relative z-10 flex gap-1 bg-white dark:bg-slate-900 shadow-sm p-1 rounded-xl mb-4 border border-slate-200 dark:border-slate-700">
                            <button onClick={() => setConsoleMode('SITREP')} className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg flex items-center justify-center gap-1 transition-all ${consoleMode === 'SITREP' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-800'}`}>
                                <Activity size={12} /> Notes
                            </button>
                            <button onClick={() => setConsoleMode('ARCHITECT')} className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg flex items-center justify-center gap-1 transition-all ${consoleMode === 'ARCHITECT' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-800'}`}>
                                <Sparkles size={12} /> AI Plan
                            </button>
                            <button onClick={() => setConsoleMode('SCAN')} className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg flex items-center justify-center gap-1 transition-all ${consoleMode === 'SCAN' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-800'}`}>
                                <ScanLine size={12} /> Import
                            </button>
                        </div>

                        <div className="flex-1 relative z-10 overflow-y-auto custom-scrollbar">
                            {consoleMode === 'SITREP' && (
                                <div className="space-y-3 animate-in fade-in slide-in-from-left-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-emerald-600 dark:text-emerald-500 flex items-center gap-1 mb-1"><CheckCircle2 size={12}/> Progress & Wins</label>
                                        <input value={sitrepData.wins} onChange={e => setSitrepData({...sitrepData, wins: e.target.value})} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-500 outline-none transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-600" placeholder="What went well today..." />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-rose-600 dark:text-rose-500 flex items-center gap-1 mb-1"><AlertTriangle size={12}/> Blockers & Issues</label>
                                        <input value={sitrepData.casualties} onChange={e => setSitrepData({...sitrepData, casualties: e.target.value})} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-rose-500 outline-none transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-600" placeholder="What held you back..." />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 mb-1"><Lightbulb size={12}/> Observations</label>
                                        <textarea value={sitrepData.intel} onChange={e => setSitrepData({...sitrepData, intel: e.target.value})} rows={2} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 outline-none transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-600 resize-none" placeholder="Any other notes..." />
                                    </div>
                                </div>
                            )}

                            {consoleMode === 'ARCHITECT' && (
                                <div className="h-full flex flex-col justify-between animate-in fade-in slide-in-from-right-4">
                                    <div className="bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-500/20 rounded-xl p-3 mb-2">
                                        <p className="text-xs font-bold text-indigo-700 dark:text-indigo-400 mb-1 flex items-center gap-2 uppercase"><Sparkles size={12}/> AI ASSISTANT</p>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed opacity-80">
                                            Describe your goal, and the AI will help break it down into actionable steps.
                                        </p>
                                    </div>
                                    {generatedPlan ? (
                                        <div className="flex-1 overflow-y-auto space-y-2 mb-3 custom-scrollbar">
                                            {generatedPlan.map((item, i) => (
                                                <div key={i} className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.title}</p>
                                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                                                            {item.type === 'milestone' ? 'Milestone' : 'Task'} • {item.deadline} • {item.priority}
                                                        </p>
                                                    </div>
                                                    <button onClick={() => handleAddPlanItem(item)} title="Tambah sebagai task" className="p-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex-none transition-colors">
                                                        <Plus size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                            <button onClick={handleResetPlan} className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-indigo-500 py-1.5 transition-colors">
                                                <RotateCcw size={11} /> Buat rencana baru
                                            </button>
                                        </div>
                                    ) : (
                                        <textarea
                                            value={aiPrompt}
                                            onChange={(e) => setAiPrompt(e.target.value)}
                                            placeholder="What do you want to achieve?"
                                            className="flex-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none focus:border-indigo-500 resize-none mb-3"
                                        />
                                    )}
                                    {aiError && (
                                        <p className="text-[11px] font-semibold text-rose-500 mb-2 flex items-center gap-1.5"><AlertCircle size={12} /> {aiError}</p>
                                    )}
                                </div>
                            )}

                            {consoleMode === 'SCAN' && (
                                <div className="h-full flex flex-col justify-center animate-in zoom-in duration-300">
                                    <div
                                        onClick={handleTriggerScan}
                                        className="flex-1 border-2 border-dashed border-amber-200 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-500/60 bg-amber-50 dark:bg-amber-500/5 hover:bg-amber-100 dark:hover:bg-amber-500/10 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all group mb-3 relative overflow-hidden"
                                    >

                                        <div className="w-12 h-12 bg-amber-200 dark:bg-amber-500/20 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform relative z-10">
                                            {isScanning ? <Loader2 size={24} className="text-amber-600 dark:text-amber-500 animate-spin" /> : <Upload size={24} className="text-amber-600 dark:text-amber-500" />}
                                        </div>
                                        <h4 className="text-sm font-bold text-amber-700 dark:text-amber-500 tracking-wide mb-1 relative z-10">
                                            {isScanning ? 'ANALYZING...' : 'UPLOAD SCHEDULE'}
                                        </h4>
                                        <p className="text-xs text-slate-500 text-center max-w-[150px] relative z-10">
                                            Supports PDF, JPG, PNG.<br/>Auto-detects schedules.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Action Footer */}
                        <div className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800 relative z-10">
                            {consoleMode === 'SITREP' && (
                                <button onClick={handleSitrepSubmit} className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold tracking-wide shadow-sm flex items-center justify-center gap-2 active:scale-95 transition-all">
                                    <Send size={16} /> Save Notes
                                </button>
                            )}
                            {consoleMode === 'ARCHITECT' && (
                                <button onClick={handleAiGenerate} disabled={!aiPrompt || isGenerating || !!generatedPlan} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold tracking-wide shadow-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50">
                                    {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                                    {isGenerating ? 'PROCESSING...' : 'GENERATE PLAN'}
                                </button>
                            )}
                            {consoleMode === 'SCAN' && (
                                <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                                    <FileText size={16} /> READY TO IMPORT
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

// Helper Icon for button
const PlusIcon = () => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 2.5V9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M2.5 6H9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    </svg>
);

export default Strategy;
