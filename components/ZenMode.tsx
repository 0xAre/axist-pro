
import React, { useState, useEffect, useMemo } from 'react';
import { playSound, fireConfetti, playAmbient, setAmbientVolume } from '../services/sound';
import { Minimize2, Play, Pause, RotateCcw, CloudRain, Volume2, Waves, Wind, Target } from 'lucide-react';
import { UnifiedTask } from '../types';
import { getFocusableTasks } from '../selectors/tasks';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    tasks?: UnifiedTask[]; // Pass tasks to select focus
}

const ZenMode: React.FC<Props> = ({ isOpen, onClose, tasks = [] }) => {
    const [timeLeft, setTimeLeft] = useState(25 * 60); // 25 mins
    const [isActive, setIsActive] = useState(false);
    const [quote, setQuote] = useState("Focus on the process, not the outcome.");
    
    // Ambient Sound State
    const [ambientType, setAmbientType] = useState<'off' | 'rain' | 'white' | 'pink'>('off');
    const [volume, setVolume] = useState(0.5);
    
    // Active Task State
    const [selectedTaskId, setSelectedTaskId] = useState<string>('');
    const focusableTasks = useMemo(() => getFocusableTasks(tasks, new Date()), [tasks]);

    // Timer Logic
    useEffect(() => {
        let interval: any = null;
        if (isActive && timeLeft > 0) {
            interval = setInterval(() => {
                setTimeLeft(time => time - 1);
            }, 1000);
        } else if (timeLeft === 0) {
            setIsActive(false);
            playAmbient('off'); // Stop sound when done
            playSound('success');
            fireConfetti();
            setTimeLeft(25 * 60);
        }
        return () => clearInterval(interval);
    }, [isActive, timeLeft]);

    // Sound Logic Effect
    useEffect(() => {
        if (isOpen && isActive) {
            playAmbient(ambientType, volume);
        } else {
            playAmbient('off');
        }
        return () => playAmbient('off');
    }, [ambientType, isActive, isOpen]);

    // Volume Effect
    useEffect(() => {
        setAmbientVolume(volume);
    }, [volume]);

    if (!isOpen) return null;

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const toggleTimer = () => {
        playSound('click');
        setIsActive(!isActive);
    };

    const resetTimer = () => {
        playSound('click');
        setIsActive(false);
        setTimeLeft(25 * 60);
    };

    const activeTask = focusableTasks.find(t => t.id === selectedTaskId);

    useEffect(() => {
        if (selectedTaskId && !focusableTasks.some(task => task.id === selectedTaskId)) {
            setSelectedTaskId('');
        }
    }, [focusableTasks, selectedTaskId]);

    return (
        <div className="fixed inset-0 z-[100] bg-[#0f172a] text-white flex flex-col items-center justify-center animate-in fade-in duration-500">
            {/* Ambient Background */}
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 animate-gradient-x"></div>
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-600 rounded-full blur-[150px] opacity-20 animate-pulse-slow"></div>
            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600 rounded-full blur-[150px] opacity-20 animate-pulse-slow"></div>

            {/* Controls Header */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-20">
                
                {/* Sound Controls */}
                <div className="flex gap-4">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-2 flex gap-1">
                        <button onClick={() => setAmbientType('off')} className={`p-3 rounded-xl transition-all ${ambientType==='off'?'bg-white/20 text-white':'text-slate-400 hover:text-white'}`}><Volume2 size={20}/></button>
                        <button onClick={() => setAmbientType('rain')} className={`p-3 rounded-xl transition-all ${ambientType==='rain'?'bg-indigo-500 text-white':'text-slate-400 hover:text-white'}`}><CloudRain size={20}/></button>
                        <button onClick={() => setAmbientType('pink')} className={`p-3 rounded-xl transition-all ${ambientType==='pink'?'bg-rose-500 text-white':'text-slate-400 hover:text-white'}`}><Waves size={20}/></button>
                        <button onClick={() => setAmbientType('white')} className={`p-3 rounded-xl transition-all ${ambientType==='white'?'bg-slate-500 text-white':'text-slate-400 hover:text-white'}`}><Wind size={20}/></button>
                    </div>
                    {ambientType !== 'off' && (
                        <div className="h-full flex items-center bg-white/10 backdrop-blur-md rounded-2xl px-4">
                            <input 
                                type="range" min="0" max="1" step="0.1" 
                                value={volume} 
                                onChange={(e) => setVolume(parseFloat(e.target.value))}
                                className="w-24 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white"
                            />
                        </div>
                    )}
                </div>

                <button 
                    onClick={() => { playSound('click'); onClose(); }} 
                    className="p-4 bg-white/10 rounded-full hover:bg-white/20 transition-all group"
                >
                    <Minimize2 className="w-8 h-8 group-hover:scale-90 transition-transform" />
                </button>
            </div>

            <div className="text-center space-y-10 relative z-10 p-6 w-full max-w-2xl">
                
                {/* Task Selection */}
                <div className="flex justify-center">
                    <div className="relative group">
                        <div className="flex items-center gap-3 bg-white/5 border border-white/10 px-6 py-3 rounded-full hover:bg-white/10 transition-all cursor-pointer">
                            <Target size={18} className={selectedTaskId ? "text-emerald-400" : "text-slate-400"} />
                            <select 
                                value={selectedTaskId}
                                onChange={(e) => setSelectedTaskId(e.target.value)}
                                className="bg-transparent appearance-none outline-none font-bold text-sm md:text-base text-center min-w-[200px] cursor-pointer"
                            >
                                <option value="" className="text-slate-900">Select Focus Task...</option>
                                {focusableTasks.map(t => (
                                    <option key={t.id} value={t.id} className="text-slate-900">{t.title}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <p className="text-indigo-300 font-black uppercase tracking-[0.5em] animate-pulse text-xs md:text-sm">
                        {isActive ? 'Deep Focus Mode' : 'Ready to Focus?'}
                    </p>
                    <h1 className="text-8xl md:text-[10rem] leading-none font-black tabular-nums tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-slate-400 drop-shadow-2xl select-none">
                        {formatTime(timeLeft)}
                    </h1>
                </div>

                <div className="max-w-xl mx-auto h-20 flex items-center justify-center">
                    <p className="text-lg md:text-xl font-medium text-slate-300 italic leading-relaxed transition-opacity duration-500">
                        "{activeTask ? `Focusing on: ${activeTask.title}` : quote}"
                    </p>
                </div>

                <div className="flex gap-6 justify-center pt-8">
                    <button 
                        onClick={toggleTimer} 
                        className="px-10 py-5 bg-white text-slate-900 rounded-3xl font-black text-xl hover:scale-105 active:scale-95 transition-all shadow-[0_0_40px_rgba(255,255,255,0.3)] flex items-center gap-3"
                    >
                        {isActive ? <><Pause fill="black" size={24}/> PAUSE</> : <><Play fill="black" size={24}/> START</>}
                    </button>
                    <button 
                        onClick={resetTimer} 
                        className="px-6 py-5 bg-slate-800 text-white rounded-3xl font-bold text-xl hover:bg-slate-700 transition-all border border-slate-700"
                    >
                        <RotateCcw />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ZenMode;
