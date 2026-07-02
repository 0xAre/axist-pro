
import React, { useState, useEffect, useRef } from 'react';
import { playSound, fireConfetti } from '../services/sound';
import { ShieldCheck, ArrowRight, BookOpen, Briefcase, Target, Heart, Scale, Globe, CheckCircle2, X } from 'lucide-react';

interface Props {
    onComplete: (name: string, avatar: string, collection: string, focusData: any) => void;
}

const AVATARS = ["Shadow", "Vortex", "Neon", "Cyber", "Ace", "Blade", "Echo", "Flux"];

const Onboarding: React.FC<Props> = ({ onComplete }) => {
    // State for Persistence
    const [step, setStep] = useState(1);
    
    // Profile State
    const [name, setName] = useState("");
    const [selectedAvatar, setSelectedAvatar] = useState(AVATARS[0]);
    const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const [primaryFocus, setPrimaryFocus] = useState<'academic' | 'career' | 'personal' | 'health' | 'balanced' | null>(null);

    // Goal Setting State
    const [gpaTarget, setGpaTarget] = useState(3.5);
    const [classCount, setClassCount] = useState(4);
    const [careerGoal, setCareerGoal] = useState("");
    const [habitGoals, setHabitGoals] = useState<string[]>([]);
    
    // Tour State
    const [tourStep, setTourStep] = useState(0);
    const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);

    // Load persisted state on mount
    useEffect(() => {
        const savedStep = localStorage.getItem('axist_onboarding_step');
        const savedData = localStorage.getItem('axist_onboarding_data');
        if (savedStep) setStep(parseInt(savedStep));
        if (savedData) {
            const data = JSON.parse(savedData);
            setName(data.name || "");
            setSelectedAvatar(data.avatar || AVATARS[0]);
            setPrimaryFocus(data.focus || null);
        }
    }, []);

    // Save state on change
    useEffect(() => {
        localStorage.setItem('axist_onboarding_step', step.toString());
        localStorage.setItem('axist_onboarding_data', JSON.stringify({ name, avatar: selectedAvatar, focus: primaryFocus }));
    }, [step, name, selectedAvatar, primaryFocus]);

    const handleNext = () => {
        playSound('click');
        setStep(prev => prev + 1);
    };

    const handleBack = () => {
        playSound('click');
        if (step > 1) setStep(prev => prev - 1);
    };

    const handleSkip = () => {
        // Instant skip without confirmation for better DX/UX
        playSound('click');
        
        const finalName = name.trim() || "Guest User";
        const finalFocus = primaryFocus || 'balanced';
        
        // Provide safe defaults
        const defaultFocusData = {
            focus: finalFocus,
            gpaTarget: 3.5,
            classCount: 4,
            careerGoal: "Explore AXIST",
            habitGoals: ["Plan Daily"]
        };

        onComplete(finalName, selectedAvatar, 'personas', defaultFocusData);
    };

    const finishOnboarding = () => {
        playSound('success');
        fireConfetti();
        const focusData = {
            focus: primaryFocus,
            gpaTarget,
            classCount,
            careerGoal,
            habitGoals
        };
        onComplete(name, selectedAvatar, 'personas', focusData);
    };

    // --- TOUR LOGIC ---
    const TOUR_STEPS = [
        { id: 'execution-pulse', text: "Track your daily completion rate here. Aim for 80%+ consistency." },
        { id: 'quick-add-btn', text: "Quickly add tasks or capture ideas from here." },
        { id: 'nav-sidebar', text: "Navigate between different life aspects using the sidebar." },
        { id: 'deep-work-widget', text: "Use the Focus Timer for deep work sessions (Academic Tab)." }, // Might be hidden if not on Academic
    ];

    useEffect(() => {
        if (step === 4) {
            const updateSpotlight = () => {
                const targetId = TOUR_STEPS[tourStep].id;
                const element = document.getElementById(targetId);
                if (element) {
                    setSpotlightRect(element.getBoundingClientRect());
                } else {
                    // Skip step if element not found (e.g. deep work widget on dashboard)
                    if (tourStep < TOUR_STEPS.length - 1) {
                        setTourStep(prev => prev + 1);
                    } else {
                        handleNext();
                    }
                }
            };
            
            // Small delay to allow DOM to settle
            setTimeout(updateSpotlight, 500);
            window.addEventListener('resize', updateSpotlight);
            return () => window.removeEventListener('resize', updateSpotlight);
        }
    }, [step, tourStep]);

    // --- RENDER HELPERS ---
    const renderStep1 = () => (
        <div className="text-center space-y-8 animate-in zoom-in duration-500">
            <div className="relative w-32 h-32 mx-auto animate-float">
                <div className="absolute inset-0 bg-indigo-500 rounded-full blur-[50px] opacity-30"></div>
                <div className="relative bg-slate-800 p-6 rounded-[2rem] shadow-2xl border border-slate-700">
                    <ShieldCheck className="w-20 h-20 text-indigo-600" />
                </div>
            </div>
            <div>
                <h1 className="text-4xl font-black tracking-tighter mb-2 text-white">AXIST <span className="text-indigo-600 italic">Pro</span></h1>
                <p className="text-slate-400 font-medium text-lg">Your Life Operating System</p>
                <p className="text-slate-500 text-sm mt-4 max-w-sm mx-auto">Manage academics, habits, goals, and finances in one powerful dashboard.</p>
            </div>
            <div className="pt-8">
                <button onClick={handleNext} className="w-full py-4 ai-gradient text-white font-black text-sm rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all">
                    Get Started
                </button>
                <button onClick={handleSkip} className="mt-4 text-slate-500 text-xs font-bold hover:text-white transition-colors">
                    Skip Tour (Instant Access)
                </button>
            </div>
        </div>
    );

    const renderStep2 = () => (
        <div className="space-y-6 animate-in slide-in-from-right duration-300">
            <div className="text-center mb-6">
                <h2 className="text-2xl font-black text-white">Setup Profile</h2>
                <p className="text-slate-400 text-sm">Create your digital persona</p>
            </div>

            <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Avatar</label>
                <div className="grid grid-cols-4 gap-3">
                    {AVATARS.map(seed => (
                        <div 
                            key={seed}
                            onClick={() => { playSound('click'); setSelectedAvatar(seed); }}
                            className={`cursor-pointer p-1 rounded-2xl border-2 transition-all duration-300 ${selectedAvatar === seed ? 'border-indigo-500 scale-110 bg-indigo-500/20 shadow-lg shadow-indigo-500/20' : 'border-transparent hover:bg-slate-800'}`}
                        >
                            <img src={`https://api.dicebear.com/7.x/personas/svg?seed=${seed}`} alt={seed} className="w-full h-full rounded-xl bg-slate-700" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Display Name</label>
                <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name..." 
                    className="w-full px-6 py-4 bg-slate-800 rounded-2xl border-2 border-transparent focus:border-indigo-500 font-bold outline-none text-white transition-all"
                    maxLength={30}
                />
            </div>

            <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Primary Focus</label>
                <div className="grid grid-cols-2 gap-3">
                    {[
                        { id: 'academic', label: 'Academic', icon: <BookOpen size={16}/> },
                        { id: 'career', label: 'Career', icon: <Briefcase size={16}/> },
                        { id: 'health', label: 'Health', icon: <Heart size={16}/> },
                        { id: 'balanced', label: 'Balanced', icon: <Scale size={16}/> }
                    ].map(opt => (
                        <button
                            key={opt.id}
                            onClick={() => setPrimaryFocus(opt.id as any)}
                            className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs transition-all ${primaryFocus === opt.id ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                        >
                            {opt.icon} {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex gap-4 pt-4">
                <button onClick={handleBack} className="flex-1 py-3 bg-slate-800 text-slate-400 font-bold rounded-xl hover:bg-slate-700">Back</button>
                <button onClick={handleNext} disabled={!name || !primaryFocus} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg">Continue</button>
            </div>
        </div>
    );

    const renderStep3 = () => (
        <div className="space-y-6 animate-in slide-in-from-right duration-300">
            <div className="text-center mb-6">
                <h2 className="text-2xl font-black text-white">Set Goals</h2>
                <p className="text-slate-400 text-sm">Tailoring experience for <span className="text-indigo-400 capitalize">{primaryFocus}</span></p>
            </div>

            {primaryFocus === 'academic' && (
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Target GPA: {gpaTarget}</label>
                        <input 
                            type="range" min="0" max="4" step="0.1" 
                            value={gpaTarget} 
                            onChange={(e) => setGpaTarget(parseFloat(e.target.value))}
                            className="w-full accent-indigo-500 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Number of Classes</label>
                        <div className="flex items-center gap-4 bg-slate-800 p-2 rounded-xl">
                            <button onClick={() => setClassCount(c => Math.max(1, c-1))} className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600 text-white">-</button>
                            <span className="flex-1 text-center font-bold text-white">{classCount}</span>
                            <button onClick={() => setClassCount(c => Math.min(10, c+1))} className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600 text-white">+</button>
                        </div>
                    </div>
                </div>
            )}

            {primaryFocus === 'career' && (
                <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Main Objective</label>
                    <textarea 
                        value={careerGoal}
                        onChange={(e) => setCareerGoal(e.target.value)}
                        placeholder="e.g. Build a portfolio, Learn React..."
                        className="w-full bg-slate-800 rounded-xl p-4 text-sm text-white focus:ring-1 focus:ring-indigo-500 outline-none h-32"
                    />
                </div>
            )}

            {(primaryFocus === 'health' || primaryFocus === 'balanced' || primaryFocus === 'personal') && (
                <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase text-indigo-500 tracking-widest ml-2">Habits to Start</label>
                    <div className="grid grid-cols-2 gap-2">
                        {['Exercise', 'Read', 'Meditate', 'Journal', 'Hydrate', 'Sleep Early'].map(h => (
                            <button 
                                key={h}
                                onClick={() => setHabitGoals(prev => prev.includes(h) ? prev.filter(x => x !== h) : [...prev, h])}
                                className={`p-2 rounded-lg text-xs font-bold border transition-all ${habitGoals.includes(h) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
                            >
                                {h}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="flex gap-4 pt-4">
                <button onClick={handleBack} className="flex-1 py-3 bg-slate-800 text-slate-400 font-bold rounded-xl hover:bg-slate-700">Back</button>
                <button onClick={handleNext} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-500 shadow-lg">Continue</button>
            </div>
        </div>
    );

    const renderStep4 = () => (
        <>
            {/* Spotlight Overlay */}
            {spotlightRect && (
                <div className="fixed inset-0 z-[250] pointer-events-none transition-all duration-500">
                    <div 
                        className="absolute bg-indigo-500/20 border-2 border-indigo-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.85)] animate-pulse-slow transition-all duration-500"
                        style={{
                            top: spotlightRect.top - 4,
                            left: spotlightRect.left - 4,
                            width: spotlightRect.width + 8,
                            height: spotlightRect.height + 8,
                        }}
                    />
                </div>
            )}

            {/* Tour Controls */}
            <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[260] w-full max-w-md px-4">
                <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl shadow-2xl text-center space-y-4">
                    <h3 className="text-lg font-black text-white">Quick Tour ({tourStep + 1}/{TOUR_STEPS.length})</h3>
                    <p className="text-slate-400 text-sm">{TOUR_STEPS[tourStep].text}</p>
                    <button 
                        onClick={() => {
                            if (tourStep < TOUR_STEPS.length - 1) setTourStep(prev => prev + 1);
                            else handleNext();
                        }}
                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl"
                    >
                        {tourStep < TOUR_STEPS.length - 1 ? 'Next' : 'Finish Tour'}
                    </button>
                </div>
            </div>
        </>
    );

    const renderStep5 = () => (
        <div className="text-center space-y-8 animate-in zoom-in duration-500">
            <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-2xl shadow-emerald-500/40 animate-bounce">
                <CheckCircle2 size={48} className="text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-black text-white mb-2">You're All Set! 🎉</h1>
                <p className="text-slate-400">Your Life OS is configured and ready.</p>
            </div>
            
            <div className="bg-slate-800/50 p-4 rounded-xl text-left space-y-2 text-sm border border-slate-700">
                <p className="text-slate-300"><strong>Profile:</strong> {name}</p>
                <p className="text-slate-300"><strong>Focus:</strong> <span className="capitalize">{primaryFocus}</span></p>
                {primaryFocus === 'academic' && <p className="text-slate-300"><strong>Target GPA:</strong> {gpaTarget}</p>}
                {primaryFocus === 'career' && <p className="text-slate-300 truncate"><strong>Goal:</strong> {careerGoal}</p>}
            </div>

            <button onClick={finishOnboarding} className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm rounded-2xl shadow-xl uppercase tracking-widest transition-all">
                Explore Dashboard
            </button>
        </div>
    );

    if (step === 4) return renderStep4();

    return (
        <div className="fixed inset-0 z-[200] bg-slate-950 flex items-center justify-center p-6">
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[100px]"></div>
                <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-600/20 rounded-full blur-[100px]"></div>
            </div>

            <div className="max-w-md w-full relative z-10">
                {/* Progress Bar */}
                <div className="flex gap-2 mb-8 justify-center">
                    {[1, 2, 3, 4, 5].map(s => (
                        <div key={s} className={`h-1.5 w-8 rounded-full transition-colors duration-300 ${s <= step ? 'bg-indigo-500' : 'bg-slate-800'}`}></div>
                    ))}
                </div>

                <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 p-8 rounded-[2.5rem] shadow-2xl">
                    {step === 1 && renderStep1()}
                    {step === 2 && renderStep2()}
                    {step === 3 && renderStep3()}
                    {step === 5 && renderStep5()}
                </div>
            </div>
        </div>
    );
};

export default Onboarding;
