import React, { useEffect, useState, useMemo, useRef } from 'react';
import { AppData, UserState } from '../types';
import { playSound, fireConfetti } from '../services/sound';
import { STORAGE_KEY } from '../services/storage';
import {
    Save, Download, RotateCcw, Bell, BellRing, User, Moon, Sun, BookOpen,
    Zap, Database, Info, Search, ChevronRight, AlertTriangle,
    Upload, Cloud, Palette, Monitor, LogOut, Settings as SettingsIcon
} from 'lucide-react';

interface Props {
    data: AppData;
    onSave: (user: UserState) => void;
    onReset: () => void;
}

// --- CONSTANTS & DEFAULTS ---
const SECTIONS = [
    { id: 'profile', label: 'Profile', icon: <User size={18} /> },
    { id: 'appearance', label: 'Appearance', icon: <Palette size={18} /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell size={18} /> },
    { id: 'academic', label: 'Academic', icon: <BookOpen size={18} /> },
    { id: 'productivity', label: 'Productivity', icon: <Zap size={18} /> },
    { id: 'data', label: 'Data & Privacy', icon: <Database size={18} /> },
    { id: 'about', label: 'About', icon: <Info size={18} /> },
];

const SECTION_KEYWORDS: Record<string, string[]> = {
    profile: ['name', 'avatar', 'bio', 'email', 'phone', 'timezone', 'language', 'currency', 'profil'],
    appearance: ['theme', 'font', 'accent', 'density', 'dark', 'light', 'tampilan'],
    notifications: ['alert', 'reminder', 'streak', 'master switch', 'notifikasi'],
    academic: ['gpa', 'semester', 'credits', 'class', 'schedule', 'akademik'],
    productivity: ['pomodoro', 'streak', 'work', 'break', 'fokus', 'produktif'],
    data: ['storage', 'sync', 'export', 'import', 'reset', 'cache', 'privacy', 'data'],
    about: ['version', 'changelog', 'update', 'about', 'tentang']
};

const AVATARS = ["Shadow", "Vortex", "Neon", "Cyber", "Ace", "Blade", "Echo", "Flux"];
const TIMEZONES = [
    "Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "UTC", "Asia/Tokyo",
    "America/New_York", "Europe/London", "Australia/Sydney", "Asia/Singapore"
];
const ACCENT_COLORS = [
    { name: 'Indigo', value: '#4f46e5' },
    { name: 'Blue', value: '#3b82f6' },
    { name: 'Emerald', value: '#10b981' },
    { name: 'Rose', value: '#f43f5e' },
    { name: 'Amber', value: '#f59e0b' },
    { name: 'Violet', value: '#8b5cf6' },
];

const SEARCH_SHORTCUTS = [
    { keywords: ['email', 'mail'], section: 'profile', selector: 'input[type="email"]', label: 'Email (Backup)' },
    { keywords: ['phone', 'sms', 'nomor'], section: 'profile', selector: 'input[type="tel"]', label: 'Phone (SMS Alerts)' },
    { keywords: ['timezone', 'zona waktu'], section: 'profile', selector: 'select', label: 'Primary Timezone' },
    { keywords: ['theme', 'dark', 'light'], section: 'appearance', selector: 'button', label: 'Theme Options' },
    { keywords: ['font', 'fontsize'], section: 'appearance', selector: 'input[type="range"]', label: 'Font Size' },
    { keywords: ['notifikasi', 'notification', 'reminder'], section: 'notifications', selector: 'input[type="checkbox"]', label: 'Notification Controls' },
    { keywords: ['gpa', 'semester', 'credits'], section: 'academic', selector: 'select, input', label: 'Academic Standards' },
    { keywords: ['pomodoro', 'break', 'streak'], section: 'productivity', selector: 'input[type="range"], input[type="checkbox"]', label: 'Productivity Rules' },
    { keywords: ['export', 'import', 'cache', 'reset'], section: 'data', selector: 'button', label: 'Data & Privacy Actions' },
    { keywords: ['version', 'update', 'changelog', 'bug'], section: 'about', selector: 'button', label: 'About Actions' }
];

const Settings: React.FC<Props> = ({ data, onSave, onReset }) => {
    const [activeSection, setActiveSection] = useState('profile');
    const [searchQuery, setSearchQuery] = useState('');
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [confirmAction, setConfirmAction] = useState<null | 'reset-data' | 'clear-cache' | 'reset-session'>(null);
    const [searchHint, setSearchHint] = useState('');
    const contentRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const importFileRef = useRef<HTMLInputElement | null>(null);

    // 0.5 — Hitung pemakaian localStorage sungguhan (bukan angka hardcode)
    const storageStats = useMemo(() => {
        const QUOTA = 5 * 1024 * 1024; // asumsi kuota umum localStorage: 5MB
        let core = 0, other = 0, rest = 0;
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i) || '';
            const bytes = ((localStorage.getItem(key)?.length || 0) + key.length) * 2; // UTF-16 ≈ 2 byte/char
            if (key.startsWith('AXIST_PRO_DATA')) core += bytes;
            else if (key.toUpperCase().startsWith('AXIST')) other += bytes;
            else rest += bytes;
        }
        return { core, other, rest, total: core + other + rest, quota: QUOTA };
    }, [data]);

    const fmtSize = (bytes: number) => bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(bytes / 1024).toFixed(1)} KB`;
    const pctOfQuota = (bytes: number) => Math.min(100, (bytes / storageStats.quota) * 100);

    // 0.4 — Export data ke file JSON
    const handleExportJson = () => {
        playSound('click');
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `axist-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // 0.4 — Import data dari file JSON (menimpa data saat ini, dengan konfirmasi)
    const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (!parsed || typeof parsed !== 'object' || !parsed.user || !Array.isArray(parsed.tasks)) {
                alert('File tidak valid: bukan file backup AXIST PRO.');
                return;
            }
            if (!confirm('Import akan MENIMPA seluruh data saat ini dengan isi file backup. Lanjutkan?')) return;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
            window.location.reload();
        } catch {
            alert('Gagal membaca file: format JSON tidak valid.');
        }
    };

    // Initialize form with defaults using nullish coalescing
    const [formData, setFormData] = useState<UserState>(() => ({
        ...data.user,
        notifications: data.user.notifications || {
            master: true, browser: false, system: true,
            tasks: { enabled: true, timing: '1hr' },
            classes: { enabled: true, timing: '15min', location: true },
            assignments: { enabled: true, timing: ['1day'] },
            exams: { enabled: true, timing: '3days' },
            streak: { enabled: true, message: "Don't break the chain!" },
            dailySummary: { enabled: false, time: '20:00', content: ['pending'] },
            weeklyReview: { enabled: false, day: 'Sunday', time: '18:00' },
            achievements: { enabled: true, animation: 'normal' }
        },
        academicSettings: data.user.academicSettings || {
            gpaScale: '4.0', gradingSystem: 'letter',
            gradeMapping: [{ grade: 'A', min: 90, max: 100 }, { grade: 'B', min: 80, max: 89 }],
            currentSemester: 'Q1 2026', academicYearStart: '2025-09-01', academicYearEnd: '2026-06-30',
            totalCredits: 120, targetCredits: 15, classDuration: 60, breakDuration: 15,
            studySessionDuration: 45, autoSchedule: false, syncCalendar: false
        },
        productivitySettings: data.user.productivitySettings || {
            pomodoro: { enabled: true, work: 25, break: 5, longBreak: 15, longBreakAfter: 4 },
            autoStart: false, sound: 'Gentle chime',
            focusMode: { enabled: false, blocked: '', whitelist: '', autoEnable: false },
            streak: { minDaily: 1, resetTime: '00:00', freeze: false, countWeekends: true },
            quickCapture: { shortcut: 'Ctrl+Shift+K', templates: '', voice: false }
        },
        appearance: {
            accentColor: '#4f46e5', fontSize: 'medium', sidebarMode: 'visible',
            enableAnimations: true, highContrast: false, density: 'comfortable' // Add density default
        },
        // Fallbacks for profile
        bio: data.user.bio || '',
        email: data.user.email || '',
        phone: data.user.phone || '',
        studentId: data.user.studentId || '',
        institution: data.user.institution || '',
        language: data.user.language || 'English',
        dateFormat: data.user.dateFormat || 'DD/MM/YYYY',
        currency: data.user.currency || 'IDR'
    }));

    // Auto-save minor changes (Appearance), explicit save for others
    useEffect(() => {
        if (activeSection === 'appearance') {
            const timer = setTimeout(() => {
                onSave(formData);
                setHasUnsavedChanges(false);
            }, 800);
            return () => clearTimeout(timer);
        } else {
            // Check if current form data differs from saved data
            const isModified = JSON.stringify(formData) !== JSON.stringify(data.user);
            setHasUnsavedChanges(isModified);
        }
    }, [formData, activeSection, onSave, data.user]); // Include dependencies

    const handleSave = () => {
        playSound('success');
        onSave(formData);
        setHasUnsavedChanges(false);
        fireConfetti();
    };

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filteredSections = useMemo(() => {
        if (!normalizedQuery) return SECTIONS;
        return SECTIONS.filter(section => {
            const keywords = SECTION_KEYWORDS[section.id] || [];
            const haystack = `${section.label} ${keywords.join(' ')}`.toLowerCase();
            return haystack.includes(normalizedQuery);
        });
    }, [normalizedQuery]);

    useEffect(() => {
        if (filteredSections.length > 0 && !filteredSections.some(section => section.id === activeSection)) {
            setActiveSection(filteredSections[0].id);
        }
    }, [filteredSections, activeSection]);

    const handleConfirmDangerAction = () => {
        if (confirmAction === 'clear-cache') {
            localStorage.removeItem('AXIST_PRO_DATA_V6');
            localStorage.removeItem('AXIST_PRO_DATA_V5');
            playSound('success');
            window.location.reload();
            return;
        }

        if (confirmAction === 'reset-data' || confirmAction === 'reset-session') {
            onReset();
            setHasUnsavedChanges(false);
            playSound('success');
        }

        setConfirmAction(null);
    };

    const focusFieldInSection = (selector: string) => {
        setTimeout(() => {
            const container = contentRef.current;
            if (!container) return;
            const target = container.querySelector<HTMLElement>(selector);
            if (!target) return;
            target.focus();
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 220);
    };

    const handleSearchSubmit = () => {
        if (!normalizedQuery) return;

        const shortcut = SEARCH_SHORTCUTS.find(item =>
            item.keywords.some(keyword => normalizedQuery.includes(keyword))
        );

        if (shortcut) {
            if (shortcut.section !== activeSection) setActiveSection(shortcut.section);
            focusFieldInSection(shortcut.selector);
            setSearchHint(`Loncat ke: ${shortcut.label}`);
            return;
        }

        if (filteredSections.length > 0) {
            const nextSection = filteredSections[0];
            if (nextSection.id !== activeSection) setActiveSection(nextSection.id);
            setSearchHint(`Menampilkan section: ${nextSection.label}`);
            return;
        }

        setSearchHint('Tidak ada hasil yang cocok untuk kata kunci ini.');
    };

    useEffect(() => {
        if (!normalizedQuery) setSearchHint('');
    }, [normalizedQuery]);

    useEffect(() => {
        if (!confirmAction) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setConfirmAction(null);
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [confirmAction]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const isShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
            if (!isShortcut) return;
            event.preventDefault();
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const renderSectionLabel = (label: string, isActive: boolean) => {
        if (!normalizedQuery) return label;
        const index = label.toLowerCase().indexOf(normalizedQuery);
        if (index === -1) return label;

        const before = label.slice(0, index);
        const match = label.slice(index, index + normalizedQuery.length);
        const after = label.slice(index + normalizedQuery.length);

        return (
            <>
                {before}
                <span className={isActive ? 'underline decoration-white decoration-2' : 'underline decoration-indigo-500 dark:decoration-indigo-300 decoration-2'}>{match}</span>
                {after}
            </>
        );
    };

    const updateField = (section: keyof UserState | string, field: string, value: any) => {
        setFormData(prev => {
            if (['notifications', 'academicSettings', 'productivitySettings'].includes(section as string)) {
                return {
                    ...prev,
                    [section]: {
                        ...prev[section as keyof UserState] as any,
                        [field]: value
                    }
                };
            }
            // Top level
            return { ...prev, [field]: value };
        });
        playSound('click');
    };

    // --- RENDERERS ---

    const renderProfile = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex flex-col md:flex-row gap-8">
                <div className="flex flex-col items-center gap-4">
                    <div className="relative group">
                        <img
                            src={`https://api.dicebear.com/7.x/${formData.avatarCollection}/svg?seed=${formData.avatar}`}
                            alt="Avatar"
                            className="w-32 h-32 rounded-3xl bg-slate-100 dark:bg-slate-800 shadow-lg border-4 border-white dark:border-slate-700"
                        />
                        <div className="absolute inset-0 bg-black/40 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-semibold cursor-pointer">
                            Ubah
                        </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                        {AVATARS.slice(0, 4).map(seed => (
                            <button
                                key={seed}
                                onClick={() => updateField('top', 'avatar', seed)}
                                className={`w-8 h-8 rounded-lg overflow-hidden border-2 ${formData.avatar === seed ? 'border-indigo-500' : 'border-transparent'}`}
                            >
                                <img src={`https://api.dicebear.com/7.x/personas/svg?seed=${seed}`} alt={seed} />
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Display Name</label>
                            <input value={formData.name} onChange={e => updateField('top', 'name', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 ring-indigo-500" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Student / Employee ID</label>
                            <input value={formData.studentId} onChange={e => updateField('top', 'studentId', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 ring-indigo-500" placeholder="Opsional" />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Bio</label>
                        <textarea value={formData.bio} onChange={e => updateField('top', 'bio', e.target.value)} rows={3} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 ring-indigo-500" placeholder="Ceritakan sedikit tentang kamu..." maxLength={200} />
                        <div className="text-right text-[10px] text-slate-400">{formData.bio?.length || 0}/200</div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-200 dark:border-white/10">
                <div className="space-y-4">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">Contact Info</h3>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Email (Backup)</label>
                        <input type="email" value={formData.email} onChange={e => updateField('top', 'email', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 ring-indigo-500" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Phone (SMS Alerts)</label>
                        <input type="tel" value={formData.phone} onChange={e => updateField('top', 'phone', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 ring-indigo-500" />
                    </div>
                </div>

                <div className="space-y-4">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">Regional</h3>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Primary Timezone</label>
                        <select value={formData.timezone} onChange={e => updateField('top', 'timezone', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none">
                            {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Language</label>
                            <select value={formData.language} onChange={e => updateField('top', 'language', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none">
                                <option value="English">English</option>
                                <option value="Indonesian">Indonesian</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Date Format</label>
                            <select value={formData.dateFormat} onChange={e => updateField('top', 'dateFormat', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none">
                                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Currency</label>
                            <select value={formData.currency} onChange={e => updateField('top', 'currency', e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none">
                                <option value="IDR">IDR (Rp)</option>
                                <option value="USD">USD ($)</option>
                                <option value="EUR">EUR (€)</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderAppearance = () => (
        <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="space-y-4">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Theme</label>
                <div className="grid grid-cols-3 gap-4">
                    {['light', 'dark', 'auto'].map(theme => (
                        <button
                            key={theme}
                            onClick={() => updateField('top', 'theme', theme)}
                            className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${formData.theme === theme ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                        >
                            {theme === 'light' ? <Sun size={24} /> : theme === 'dark' ? <Moon size={24} /> : <Monitor size={24} />}
                            <span className="text-xs font-bold capitalize">{theme}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-4">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Accent Color</label>
                <div className="flex gap-3 flex-wrap">
                    {ACCENT_COLORS.map(color => (
                        <button
                            key={color.name}
                            onClick={() => updateField('top', 'accentColor', color.value)}
                            className={`w-10 h-10 rounded-full border-2 transition-transform hover:scale-110 ${formData.accentColor === color.value ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                            style={{ backgroundColor: color.value }}
                            title={color.name}
                        />
                    ))}
                    <div className="relative">
                        <input
                            type="color"
                            value={formData.accentColor}
                            onChange={e => updateField('top', 'accentColor', e.target.value)}
                            className="w-10 h-10 rounded-full overflow-hidden cursor-pointer border-0 p-0"
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                    <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Font Size</label>
                    <input
                        type="range" min="0" max="3" step="1"
                        value={['small', 'medium', 'large', 'xl'].indexOf(formData.fontSize || 'medium')}
                        onChange={e => updateField('top', 'fontSize', ['small', 'medium', 'large', 'xl'][parseInt(e.target.value)])}
                        className="w-full accent-indigo-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="flex justify-between text-xs font-bold text-slate-400">
                        <span>Small</span><span>Medium</span><span>Large</span><span>XL</span>
                    </div>
                    <div className={`p-4 bg-slate-100 dark:bg-slate-800 rounded-xl text-${formData.fontSize === 'small' ? 'xs' : formData.fontSize === 'large' ? 'lg' : formData.fontSize === 'xl' ? 'xl' : 'sm'}`}>
                        The quick brown fox jumps over the lazy dog.
                    </div>
                </div>

                <div className="space-y-4">
                    <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">UI Density</label>
                    <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                        {['compact', 'comfortable', 'spacious'].map(d => (
                            <button
                                key={d}
                                onClick={() => updateField('top', 'density', d)}
                                className={`flex-1 py-2 rounded-lg text-xs font-bold capitalize transition-all ${formData.density === d ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-900'}`}
                            >
                                {d}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );

    const renderNotifications = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex items-center justify-between p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl border border-indigo-100 dark:border-indigo-500/20 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 rounded-lg text-indigo-600">
                        <Bell size={20} />
                    </div>
                    <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">Master Switch</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Enable atau matikan semua notifikasi</p>
                    </div>
                </div>
                <button
                    onClick={() => updateField('notifications', 'master', !formData.notifications?.master)}
                    className={`w-12 h-6 rounded-full relative transition-colors ${formData.notifications?.master ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
                >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${formData.notifications?.master ? 'left-7' : 'left-1'}`}></div>
                </button>
            </div>

            {/* Telegram Reminder (Fase 7) */}
            <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-sky-100 dark:bg-sky-500/20 rounded-lg text-sky-600 dark:text-sky-400 text-sm font-black">✈</div>
                    <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">Pengingat Telegram</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Alert tugas deadline via bot Telegram (butuh cloud aktif)</p>
                    </div>
                </div>
                <input
                    type="text"
                    value={formData.telegramChatId || ''}
                    onChange={e => setFormData(prev => ({ ...prev, telegramChatId: e.target.value }))}
                    placeholder="Telegram Chat ID — mis. 123456789"
                    className="w-full mt-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    Cara dapat Chat ID: kirim pesan ke <span className="font-mono text-indigo-500">@userinfobot</span> di Telegram, salin angka ID-nya ke sini. Reminder dikirim otomatis tiap pagi lewat cloud (Supabase Edge Function).
                </p>
            </div>

            <div className={`space-y-4 ${!formData.notifications?.master ? 'opacity-50 pointer-events-none' : ''}`}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Category: Tasks */}
                    <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">Tasks & Reminders</span>
                            <input
                                type="checkbox"
                                checked={formData.notifications?.tasks.enabled}
                                onChange={e => {
                                    const tasks = { ...formData.notifications!.tasks, enabled: e.target.checked };
                                    updateField('notifications', 'tasks', tasks);
                                }}
                                className="w-4 h-4 accent-indigo-600"
                            />
                        </div>
                        <select
                            value={formData.notifications?.tasks.timing}
                            onChange={e => {
                                const tasks = { ...formData.notifications!.tasks, timing: e.target.value };
                                updateField('notifications', 'tasks', tasks);
                            }}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                            <option value="15min">15 Minutes Before</option>
                            <option value="1hr">1 Hour Before</option>
                            <option value="3hr">3 Hours Before</option>
                        </select>
                    </div>

                    {/* Category: Streak */}
                    <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">Streak Warnings</span>
                            <input
                                type="checkbox"
                                checked={formData.notifications?.streak.enabled}
                                onChange={e => {
                                    const streak = { ...formData.notifications!.streak, enabled: e.target.checked };
                                    updateField('notifications', 'streak', streak);
                                }}
                                className="w-4 h-4 accent-indigo-600"
                            />
                        </div>
                        <input
                            type="text"
                            value={formData.notifications?.streak.message}
                            onChange={e => {
                                const streak = { ...formData.notifications!.streak, message: e.target.value };
                                updateField('notifications', 'streak', streak);
                            }}
                            placeholder="Pesan motivasi custom..."
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                        />
                    </div>
                </div>
            </div>
        </div>
    );

    const renderAcademic = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">Academic Standards</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">GPA Scale</label>
                        <select
                            value={formData.academicSettings?.gpaScale}
                            onChange={e => updateField('academicSettings', 'gpaScale', e.target.value)}
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none"
                        >
                            <option value="4.0">4.0 Scale</option>
                            <option value="5.0">5.0 Scale</option>
                            <option value="100">Percentage (0-100)</option>
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Current Semester</label>
                        <input
                            value={formData.academicSettings?.currentSemester}
                            onChange={e => updateField('academicSettings', 'currentSemester', e.target.value)}
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none"
                        />
                    </div>
                </div>
                <div className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Target Credits / Sem</label>
                        <input
                            type="number"
                            value={formData.academicSettings?.targetCredits}
                            onChange={e => updateField('academicSettings', 'targetCredits', parseInt(e.target.value))}
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] uppercase font-black text-slate-500 tracking-widest">Default Class Duration (min)</label>
                        <select
                            value={formData.academicSettings?.classDuration}
                            onChange={e => updateField('academicSettings', 'classDuration', parseInt(e.target.value))}
                            className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-slate-100 outline-none"
                        >
                            <option value={45}>45 Minutes</option>
                            <option value={60}>60 Minutes</option>
                            <option value={90}>90 Minutes</option>
                            <option value={120}>120 Minutes</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-white/10">
                <button disabled title="Belum tersedia — gunakan AI Scan di tab Strategy untuk import jadwal" className="flex items-center gap-2 text-slate-400 font-semibold text-xs opacity-60 cursor-not-allowed">
                    <Upload size={14} /> Import Schedule from .ics (segera)
                </button>
            </div>
        </div>
    );

    const renderProductivity = () => (
        <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
            {/* Pomodoro */}
            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <h3 className="font-bold text-sm uppercase tracking-wide text-slate-900 dark:text-white">Pomodoro Timer</h3>
                    <div className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${formData.productivitySettings?.pomodoro.enabled ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'}`}>
                        {formData.productivitySettings?.pomodoro.enabled ? 'ENABLED' : 'DISABLED'}
                    </div>
                </div>
                <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-6">
                    <div>
                        <label className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                            <span>Work Duration</span>
                            <span>{formData.productivitySettings?.pomodoro.work} min</span>
                        </label>
                        <input
                            type="range" min="15" max="60" step="5"
                            value={formData.productivitySettings?.pomodoro.work}
                            onChange={e => {
                                const pomodoro = { ...formData.productivitySettings!.pomodoro, work: parseInt(e.target.value) };
                                updateField('productivitySettings', 'pomodoro', pomodoro);
                            }}
                            className="w-full h-2 bg-indigo-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                    </div>
                    <div>
                        <label className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                            <span>Break Duration</span>
                            <span>{formData.productivitySettings?.pomodoro.break} min</span>
                        </label>
                        <input
                            type="range" min="3" max="15" step="1"
                            value={formData.productivitySettings?.pomodoro.break}
                            onChange={e => {
                                const pomodoro = { ...formData.productivitySettings!.pomodoro, break: parseInt(e.target.value) };
                                updateField('productivitySettings', 'pomodoro', pomodoro);
                            }}
                            className="w-full h-2 bg-emerald-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        />
                    </div>
                </div>
            </div>

            {/* Streak */}
            <div className="space-y-4">
                <h3 className="font-bold text-sm uppercase tracking-wide text-slate-900 dark:text-white">Streak Logic</h3>
                <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex items-center justify-between">
                    <div>
                        <p className="font-bold text-sm text-slate-900 dark:text-white">Include Weekends</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Should Saturday/Sunday count for streaks?</p>
                    </div>
                    <input
                        type="checkbox"
                        checked={formData.productivitySettings?.streak.countWeekends}
                        onChange={e => {
                            const streak = { ...formData.productivitySettings!.streak, countWeekends: e.target.checked };
                            updateField('productivitySettings', 'streak', streak);
                        }}
                        className="w-5 h-5 accent-indigo-600"
                    />
                </div>
            </div>
        </div>
    );

    const renderData = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                    <Cloud size={20} className="text-indigo-500" />
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">Storage & Sync</h3>
                </div>

                {/* Storage Bar — dihitung dari localStorage sungguhan (0.5) */}
                <div className="space-y-2 mb-6">
                    <div className="flex justify-between text-xs font-bold text-slate-500">
                        <span>Used: {fmtSize(storageStats.total)}</span>
                        <span>Total: 5 MB (LocalStorage)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                        <div className="bg-indigo-500 h-full" style={{ width: `${pctOfQuota(storageStats.core)}%` }}></div>
                        <div className="bg-emerald-500 h-full" style={{ width: `${pctOfQuota(storageStats.other)}%` }}></div>
                        <div className="bg-amber-500 h-full" style={{ width: `${pctOfQuota(storageStats.rest)}%` }}></div>
                    </div>
                    <div className="flex gap-4 text-[10px] font-bold">
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500"></div> Data Utama ({fmtSize(storageStats.core)})</span>
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Cache AXIST ({fmtSize(storageStats.other)})</span>
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-500"></div> Lainnya ({fmtSize(storageStats.rest)})</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button onClick={handleExportJson} className="py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors active:scale-95 flex items-center justify-center gap-2">
                        <Download size={14} /> Export JSON
                    </button>
                    <button onClick={() => importFileRef.current?.click()} className="py-3 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors active:scale-95 flex items-center justify-center gap-2">
                        <Upload size={14} /> Import Data
                    </button>
                    <input ref={importFileRef} type="file" accept="application/json,.json" onChange={handleImportJson} className="hidden" />
                </div>
            </div>

            <div className="p-6 bg-rose-50 dark:bg-rose-900/10 border border-rose-200 dark:border-rose-900/30 rounded-2xl">
                <div className="flex items-start gap-3">
                    <AlertTriangle size={20} className="text-rose-500 mt-1" />
                    <div>
                        <h4 className="font-bold text-rose-600 dark:text-rose-400 text-sm mb-1">Danger Zone</h4>
                        <p className="text-xs text-rose-500/80 mb-4">Aksi di bawah ini tidak bisa dibatalkan.</p>
                        <div className="flex gap-3">
                            <button onClick={() => setConfirmAction('reset-data')} className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold rounded-xl transition-colors active:scale-95 shadow-sm">
                                Reset Semua Data
                            </button>
                            <button onClick={() => setConfirmAction('clear-cache')} className="px-4 py-2 border border-rose-300 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/20 text-xs font-semibold rounded-xl transition-colors active:scale-95">
                                Hapus Cache
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderAbout = () => (
        <div className="text-center py-12 space-y-6 animate-in zoom-in duration-300">
            <div className="w-20 h-20 bg-indigo-600 rounded-3xl mx-auto shadow-xl shadow-indigo-600/30 flex items-center justify-center">
                <span className="text-3xl font-black text-white">AX</span>
            </div>
            <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">AXIST Pro</h2>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Version 2.1.0 (Stable)</p>
            </div>
            <div className="flex flex-col gap-2 max-w-xs mx-auto">
                <button disabled title="Belum tersedia — update manual via git pull" className="py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold opacity-50 cursor-not-allowed">
                    Cek Pembaruan (segera)
                </button>
                <button onClick={() => window.open('https://github.com/0xAre/axist-pro/commits/master', '_blank', 'noopener')} className="py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors active:scale-95">
                    Changelog
                </button>
                <button onClick={() => window.open('https://github.com/0xAre/axist-pro/issues/new', '_blank', 'noopener')} className="py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors active:scale-95 text-rose-500">
                    Laporkan Bug
                </button>
            </div>
            <p className="text-[10px] text-slate-400">
                Designed & Built by Arutala Project.<br />
                © 2025 All Rights Reserved.
            </p>
        </div>
    );

    const activeContent = useMemo(() => {
        switch (activeSection) {
            case 'profile': return renderProfile();
            case 'appearance': return renderAppearance();
            case 'notifications': return renderNotifications();
            case 'academic': return renderAcademic();
            case 'productivity': return renderProductivity();
            case 'data': return renderData();
            case 'about': return renderAbout();
            default: return renderProfile();
        }
    }, [activeSection, formData]);

    const confirmMeta = useMemo(() => {
        switch (confirmAction) {
            case 'reset-data':
                return {
                    title: 'Reset semua data?',
                    description: 'Semua data aplikasi akan kembali ke default.',
                    cta: 'Ya, Reset Data'
                };
            case 'clear-cache':
                return {
                    title: 'Hapus cache lokal?',
                    description: 'Cache aplikasi akan dihapus dan halaman direfresh.',
                    cta: 'Hapus Cache'
                };
            case 'reset-session':
                return {
                    title: 'Reset sesi sekarang?',
                    description: 'Perubahan sesi saat ini akan dikosongkan.',
                    cta: 'Reset Sesi'
                };
            default:
                return null;
        }
    }, [confirmAction]);

    return (
        <div className="w-full h-full flex flex-col p-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500 relative">
            {confirmAction && confirmMeta && (
                <div className="fixed inset-0 z-[250] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-6">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center flex-shrink-0">
                                <AlertTriangle size={18} />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{confirmMeta.title}</h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400">{confirmMeta.description}</p>
                            </div>
                        </div>
                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                onClick={() => setConfirmAction(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                onClick={handleConfirmDangerAction}
                                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold shadow-sm active:scale-95 transition-colors"
                            >
                                {confirmMeta.cta}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <header className="flex-none flex justify-between items-end gap-6 mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-sm">
                        <SettingsIcon size={24} className="text-white" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Settings</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">Atur profil, preferensi, dan sistem aplikasi kamu</p>
                    </div>
                </div>
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    Active section:
                    <span className="text-indigo-600 dark:text-indigo-400">{SECTIONS.find(s => s.id === activeSection)?.label}</span>
                </div>
            </header>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-5 overflow-hidden">
            {/* Sidebar / Tabs (2 Cols on Desktop, Full on Mobile) */}
            <div className="w-full md:w-64 flex-shrink-0 flex flex-col gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0 custom-scrollbar h-auto md:h-full">
                {filteredSections.length === 0 ? (
                    <div className="px-4 py-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900">
                        Tidak ada section yang cocok.
                    </div>
                ) : (
                    filteredSections.map(section => (
                        <button
                            key={section.id}
                            onClick={() => { setActiveSection(section.id); playSound('click'); }}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all whitespace-nowrap flex-shrink-0 active:scale-95 ${activeSection === section.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm'}`}
                        >
                            {section.icon}
                            {renderSectionLabel(section.label, activeSection === section.id)}
                        </button>
                    ))
                )}
                
                <div className="mt-auto hidden md:block border-t border-slate-200 dark:border-slate-700 pt-4">
                    <button
                        onClick={() => { playSound('click'); setConfirmAction('reset-session'); }}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all whitespace-nowrap w-full text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 active:scale-95"
                    >
                        <LogOut size={18} />
                        Reset Sesi
                    </button>
                </div>
            </div>

            {/* Main Content (10 Cols on Desktop) */}
            <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col relative h-full">
                {/* Search Header */}
                <div className="p-4 md:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md z-10">
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                        <span className="hidden md:inline text-xs font-semibold text-slate-500 dark:text-slate-400">Settings</span>
                        <ChevronRight size={14} className="hidden md:inline" />
                        <span className="font-bold text-slate-900 dark:text-white">{SECTIONS.find(s => s.id === activeSection)?.label}</span>
                    </div>
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            placeholder="Cari pengaturan..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSearchSubmit();
                                }
                            }}
                            className="pl-9 pr-10 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 ring-indigo-500 w-32 md:w-64 transition-all"
                        />
                        <span className="hidden md:inline absolute right-9 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 pointer-events-none">Ctrl+K</span>
                        <button
                            onClick={handleSearchSubmit}
                            className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                            title="Cari"
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>

                {/* Scrollable Form Area - Max Width Constraint Added */}
                <div ref={contentRef} className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar pb-24">
                    <div className="max-w-[900px] mx-auto">
                        {normalizedQuery && (
                            <div className="mb-5 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-500/20 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                                Search aktif: "{searchQuery}" • {filteredSections.length} section ditemukan.
                            </div>
                        )}
                        {searchHint && (
                            <div className="mb-5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                {searchHint}
                            </div>
                        )}
                        {filteredSections.length === 0 ? (
                            <div className="py-16 text-center text-slate-500 dark:text-slate-400">
                                <p className="text-sm font-semibold">Tidak ada hasil pencarian</p>
                                <p className="text-xs mt-1">Coba keyword lain seperti "theme", "gpa", atau "notifikasi".</p>
                            </div>
                        ) : (
                            activeContent
                        )}
                    </div>
                </div>

                {/* Floating Action Bar */}
                {hasUnsavedChanges && (
                    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-3 rounded-2xl border border-slate-700 shadow-xl flex items-center gap-4 animate-in slide-in-from-bottom-10 z-20 w-[90%] md:w-auto justify-between md:justify-center">
                        <span className="text-xs font-semibold whitespace-nowrap">Perubahan belum disimpan</span>
                        <div className="h-4 w-px bg-white/20 hidden md:block"></div>
                        <div className="flex gap-4">
                            <button onClick={() => { setFormData(data.user); setHasUnsavedChanges(false); }} className="text-xs font-semibold text-slate-400 hover:text-white transition-colors">Batal</button>
                            <button onClick={handleSave} className="text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 px-4 py-1.5 rounded-xl transition-colors shadow-sm active:scale-95">Simpan</button>
                        </div>
                    </div>
                )}
            </div>
            </div>
        </div>
    );
};

export default Settings;