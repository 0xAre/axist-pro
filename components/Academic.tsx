
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AppData, ScheduleItem } from '../types';
import { 
    Clock, Plus, MapPin, User, MoreHorizontal, 
    CheckCircle2, Filter, Play, Pause, 
    StopCircle, Zap, BookOpen, GraduationCap,
    Calendar as CalendarIcon, ChevronRight, ChevronLeft,
    Sparkles, Loader2, FileText
} from 'lucide-react';
import { playSound } from '../services/sound';
import { requestNotificationPermission, sendNotification } from '../services/notifications';
import { parseScheduleDocument } from '../services/gemini';
import { getAcademicTasks } from '../selectors/tasks';
import { getNextClass, getScheduleForDay } from '../selectors/schedule';

interface Props {
  data: AppData; 
  onOpenCommand: (mode: 'class' | 'assignment', initialData?: any) => void;
  onDelete: (type: 'class' | 'assignment', id: string) => void;
  onImportSchedule: (parsed: any) => void;
  onAddClass: (data: any) => void; 
  onUpdateClass: (id: string, updates: Partial<ScheduleItem>) => void;
  onBulkDeleteClasses: (ids: string[]) => void;
}

const Academic: React.FC<Props> = ({ 
    data, onOpenCommand, onDelete, onImportSchedule 
}) => {

    const dayOrder = [1, 2, 3, 4, 5, 6, 0];
    const [selectedDaySlot, setSelectedDaySlot] = useState<number>(() => {
            const today = new Date().getDay();
            const index = dayOrder.indexOf(today);
            return index === -1 ? 0 : index;
    });
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
    const [currentTime, setCurrentTime] = useState(new Date());
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timerDuration, setTimerDuration] = useState(0);
  const [isBreak, setIsBreak] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'pending' | 'exams'>('pending');

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const fullDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // Durasi pomodoro dari Settings (0.7) — fallback 25/5 menit jika belum diatur
  const pomodoroWork = data.user.productivitySettings?.pomodoro?.work || 25;
  const pomodoroBreak = data.user.productivitySettings?.pomodoro?.break || 5;

  // Timer Logic
  useEffect(() => {
      const tick = () => {
          setCurrentTime(new Date());
          const now = new Date();
          if (isTimerActive) {
              setTimerDuration(prev => {
                  const limit = (isBreak ? pomodoroBreak : pomodoroWork) * 60;
                  if (prev + 1 >= limit) {
                      playSound('success');
                      sendNotification(isBreak ? "Break Over" : "Session Complete", "Time to switch modes!");
                      setIsBreak(!isBreak);
                      return 0;
                  }
                  return prev + 1;
              });
          }
      };
      const interval = setInterval(tick, 1000);
      return () => clearInterval(interval);
  }, [isTimerActive, isBreak, pomodoroWork, pomodoroBreak]);

  useEffect(() => {
      requestNotificationPermission();
  }, []);

  const handleAIImport = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      setIsImporting(true);
      playSound('click');
      
      try {
          const base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.readAsDataURL(file);
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = error => reject(error);
          });

          const parsedData = await parseScheduleDocument(base64Data);
          
          if (parsedData) {
              onImportSchedule(parsedData);
              playSound('success');
              alert(`AI Analysis Complete: Found ${parsedData.classes?.length || 0} classes.`);
          } else {
              alert("Could not analyze schedule. Try a clearer image.");
          }
      } catch (error) {
          console.error("AI Import Failed:", error);
          alert("Error importing schedule.");
      } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
      }
  };

  const nextClass = useMemo(() => getNextClass(data.schedule, currentTime), [data.schedule, currentTime]);

  const timeToNext = useMemo(() => {
      if (!nextClass) return '';
      const classTime = new Date(currentTime);
      const [hour, minute] = nextClass.time.split(':').map(Number);
      classTime.setHours(hour || 0, minute || 0, 0, 0);

      const dayDiff = nextClass.day - currentTime.getDay();
      if (dayDiff < 0 || (dayDiff === 0 && classTime < currentTime)) {
          classTime.setDate(classTime.getDate() + ((dayDiff + 7) % 7 || 7));
      } else {
          classTime.setDate(classTime.getDate() + dayDiff);
      }

      const diffMins = Math.max(0, Math.floor((classTime.getTime() - currentTime.getTime()) / 60000));
      const hours = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      return `${hours}h ${mins}m`;
  }, [currentTime, nextClass]);

  const formatTimer = (seconds: number) => {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getSubjectColor = (cat: string) => {
      switch(cat) {
          case 'math_science': return 'bg-blue-500 text-white';
          case 'physics': return 'bg-indigo-500 text-white';
          case 'biology': return 'bg-emerald-500 text-white';
          case 'history': return 'bg-amber-500 text-white';
          default: return 'bg-slate-500 text-white';
      }
  };

  const getSubjectBg = (cat: string) => {
      switch(cat) {
          case 'math_science': return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20';
          case 'physics': return 'bg-indigo-50 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/20';
          case 'biology': return 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20';
          case 'history': return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20';
          default: return 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700';
      }
  };

  const selectedDayIndex = dayOrder[selectedDaySlot];

  // Memoized Data Selectors
  const todaysClasses = useMemo(() => {
      return getScheduleForDay(data.schedule, selectedDayIndex);
  }, [data.schedule, selectedDayIndex]);

  // Unified Assignment Selector
  const assignments = useMemo(() => {
      return getAcademicTasks(data, filterType);
  }, [data.tasks, filterType]);

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
      <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={handleFileChange} />

      <header className="flex-none flex justify-between items-end gap-6 mb-6">
        <div>
            <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">Academic</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Study Hub</h1>
        </div>
        <div className="flex gap-3">
            <button onClick={handleAIImport} disabled={isImporting} className="px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-violet-500/20 active:scale-95 disabled:opacity-70">
                {isImporting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} 
                {isImporting ? 'Analyzing...' : 'AI Scan'}
            </button>
            <button onClick={() => onOpenCommand('assignment')} className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold hover:border-indigo-500 text-slate-600 dark:text-slate-300 transition-all flex items-center gap-2 shadow-sm">
                <FileText size={16} /> Task
            </button>
            <button onClick={() => onOpenCommand('class')} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/20 active:scale-95">
                <Plus size={16} /> Class
            </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-12 gap-5">
        {/* LEFT COL: Classes & Next Up */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-5 h-full">
            <div className="flex-none h-64 relative overflow-hidden rounded-[2rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm group">
                {nextClass ? (
                    <>
                        <div className={`absolute top-0 left-0 bottom-0 w-3 ${getSubjectColor(nextClass.category || 'other')}`}></div>
                        <div className="absolute top-0 right-0 p-8 opacity-10"><BookOpen size={200} /></div>
                        <div className="relative z-10 p-8 h-full flex flex-col justify-between">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-3 mb-2">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">Up Next</span>
                                        <span className="text-xs font-bold text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 px-2 py-1 rounded-lg flex items-center gap-1"><Clock size={12} /> {timeToNext} left</span>
                                    </div>
                                    <h2 className="text-4xl font-black text-slate-900 dark:text-white leading-tight max-w-lg truncate">{nextClass.name}</h2>
                                    <p className="text-lg text-slate-500 dark:text-slate-400 font-medium mt-1">{nextClass.time} • {nextClass.building || 'Main'}, Room {nextClass.room}</p>
                                </div>
                            </div>
                            <div className="flex gap-6 mt-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-500"><User size={20} /></div>
                                    <div><p className="text-[10px] font-bold uppercase text-slate-400">Professor</p><p className="text-sm font-bold text-slate-900 dark:text-white">{nextClass.professor || 'TBA'}</p></div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-500"><MapPin size={20} /></div>
                                    <div><p className="text-[10px] font-bold uppercase text-slate-400">Location</p><p className="text-sm font-bold text-slate-900 dark:text-white">{nextClass.room}</p></div>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center p-8">
                        <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-500/10 rounded-full flex items-center justify-center text-emerald-500 mb-4"><CheckCircle2 size={32} /></div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">All Clear</h3>
                        <p className="text-sm text-slate-500 mt-1">No upcoming classes soon.</p>
                    </div>
                )}
            </div>

            <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-6 flex-none">
                    <div className="flex items-center gap-2">
                        <button onClick={() => setSelectedDaySlot(prev => (prev === 0 ? 6 : prev - 1))} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"><ChevronLeft size={18}/></button>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white w-32 text-center">{fullDays[selectedDaySlot]}</h3>
                        <button onClick={() => setSelectedDaySlot(prev => (prev === 6 ? 0 : prev + 1))} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"><ChevronRight size={18}/></button>
                    </div>
                    <div className="flex gap-1">
                        {days.map((d, i) => (
                            <button key={d} onClick={() => setSelectedDaySlot(i)} className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all ${selectedDaySlot === i ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'}`}>{d.charAt(0)}</button>
                        ))}
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2">
                    {todaysClasses.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-60"><CalendarIcon size={32} className="mb-2"/><p className="text-sm font-medium">No classes</p></div>
                    ) : (
                        todaysClasses.map((cls) => (
                            <div key={cls.id} className={`flex items-center gap-4 p-4 rounded-2xl border transition-all hover:shadow-md ${getSubjectBg(cls.category || 'other')}`}>
                                <div className="text-center min-w-[60px]">
                                    <p className="text-sm font-black text-slate-900 dark:text-white">{cls.time}</p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase">{cls.endTime || '1h'}</p>
                                </div>
                                <div className="w-1 h-10 bg-slate-300 dark:bg-slate-600 rounded-full"></div>
                                <div className="flex-1">
                                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">{cls.name}</h4>
                                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                                        <span className="flex items-center gap-1"><MapPin size={10}/> {cls.room}</span>
                                        {cls.credits && <span className="flex items-center gap-1"><GraduationCap size={10}/> {cls.credits} SKS</span>}
                                    </div>
                                </div>
                                <button onClick={() => onDelete('class', cls.id)} className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg text-slate-400 transition-colors"><MoreHorizontal size={16} /></button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>

        {/* RIGHT COL: Timer & Assignments */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-5 h-full">
            <div className="flex-none bg-indigo-900 dark:bg-[#1e1b4b] rounded-[2rem] p-6 text-white shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 rounded-full blur-[50px]"></div>
                <div className="relative z-10">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-widest"><Zap size={14} /> Study Mode</div>
                        <div className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isBreak ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>{isBreak ? 'Break' : 'Focus'}</div>
                    </div>
                    <div className="text-center mb-6"><span className="text-6xl font-mono font-black tabular-nums tracking-tighter">{formatTimer(timerDuration)}</span></div>
                    <div className="grid grid-cols-3 gap-2">
                        <button onClick={() => setIsTimerActive(!isTimerActive)} className="col-span-2 py-3 bg-white text-indigo-900 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-50 transition-colors">{isTimerActive ? <Pause size={14} fill="currentColor"/> : <Play size={14} fill="currentColor"/>} {isTimerActive ? 'PAUSE' : 'START'}</button>
                        <button onClick={() => { setIsTimerActive(false); setTimerDuration(0); }} className="py-3 bg-indigo-800 hover:bg-indigo-700 text-indigo-200 rounded-xl flex items-center justify-center transition-colors"><StopCircle size={16} /></button>
                    </div>
                </div>
            </div>

            <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-4 flex-none">
                    <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm"><Filter size={16} className="text-slate-400"/> Active Tasks</h3>
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                        <button onClick={() => setFilterType('pending')} className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${filterType === 'pending' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600' : 'text-slate-400'}`}>Due</button>
                        <button onClick={() => setFilterType('exams')} className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${filterType === 'exams' ? 'bg-white dark:bg-slate-700 shadow-sm text-rose-600' : 'text-slate-400'}`}>Exams</button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1">
                    {assignments.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 opacity-60"><CheckCircle2 size={24} className="mb-2"/><p className="text-xs">No active tasks</p></div>
                    ) : (
                        assignments.map((task) => (
                            <div key={task.id} className="group p-3 border border-slate-100 dark:border-slate-800 hover:border-indigo-200 dark:hover:border-indigo-500/30 rounded-xl bg-slate-50 dark:bg-slate-800/50 transition-all">
                                <div className="flex justify-between items-start mb-1">
                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${task.academic?.examType ? 'bg-rose-100 text-rose-600' : 'bg-indigo-100 text-indigo-600'}`}>{task.academic?.examType ? 'Exam' : 'Task'}</span>
                                    {task.dueDate && <span className="text-[10px] font-mono text-slate-400">{new Date(task.dueDate).toLocaleDateString(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', {month:'short', day:'numeric'})}</span>}
                                </div>
                                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug group-hover:text-indigo-600 transition-colors">{task.title}</h4>
                                <div className="flex justify-between items-center mt-2">
                                    <span className="text-[10px] text-slate-400 truncate max-w-[100px]">{task.academic?.subject || 'General'}</span>
                                    <button onClick={() => onDelete('assignment', task.id)} className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white dark:hover:bg-slate-700 rounded text-slate-400 hover:text-rose-500 transition-all"><CheckCircle2 size={14} /></button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Academic;
