import React, { useEffect, useMemo, useState } from 'react';
import { HealthEntry } from '../types';
import { playSound } from '../services/sound';
import {
    getStravaConfig, buildAuthUrl, getTokens, clearTokens, isConnected,
    fetchStravaEntries, getHealthInsight,
} from '../services/strava';
import {
    HeartPulse, Plus, Trash2, Footprints, Bike, Waves, Dumbbell, Activity as ActivityIcon,
    RefreshCw, Link2, Unlink, Sparkles, Loader2, AlertCircle, X, Flame, Timer, MapPin,
} from 'lucide-react';

interface Props {
    entries: HealthEntry[];
    onUpdate: (entries: HealthEntry[]) => void;
}

const TYPE_META: Record<HealthEntry['type'], { label: string; icon: React.ReactNode; cls: string }> = {
    run: { label: 'Lari', icon: <Footprints size={15} />, cls: 'bg-orange-500/15 text-orange-500' },
    ride: { label: 'Sepeda', icon: <Bike size={15} />, cls: 'bg-sky-500/15 text-sky-500' },
    walk: { label: 'Jalan', icon: <Footprints size={15} />, cls: 'bg-emerald-500/15 text-emerald-500' },
    swim: { label: 'Renang', icon: <Waves size={15} />, cls: 'bg-cyan-500/15 text-cyan-500' },
    workout: { label: 'Workout', icon: <Dumbbell size={15} />, cls: 'bg-violet-500/15 text-violet-500' },
    other: { label: 'Lainnya', icon: <ActivityIcon size={15} />, cls: 'bg-slate-500/15 text-slate-500' },
};

const newId = () => `hlt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const Health: React.FC<Props> = ({ entries, onUpdate }) => {
    // Manual form
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState('');
    const [type, setType] = useState<HealthEntry['type']>('run');
    const [durationMin, setDurationMin] = useState('');
    const [distanceKm, setDistanceKm] = useState('');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

    // Strava
    const [stravaConfigured, setStravaConfigured] = useState(false);
    const [stravaClientId, setStravaClientId] = useState<string | null>(null);
    const [connected, setConnected] = useState(isConnected());
    const [syncBusy, setSyncBusy] = useState(false);

    // AI
    const [insight, setInsight] = useState<string | null>(null);
    const [insightBusy, setInsightBusy] = useState(false);

    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        getStravaConfig().then(cfg => {
            setStravaConfigured(cfg.configured);
            setStravaClientId(cfg.clientId);
        });
    }, []);

    const notify = (t: 'success' | 'error', text: string) => {
        setMessage({ type: t, text });
        playSound(t === 'success' ? 'success' : 'click');
    };

    // ===== Manual entry =====
    const handleAdd = () => {
        if (!title.trim() || !durationMin) return;
        const entry: HealthEntry = {
            id: newId(),
            date,
            type,
            title: title.trim(),
            durationMin: Number(durationMin) || 0,
            distanceKm: distanceKm ? Number(distanceKm) : undefined,
            source: 'manual',
        };
        onUpdate([entry, ...entries]);
        setTitle(''); setDurationMin(''); setDistanceKm('');
        setShowForm(false);
        playSound('success');
    };

    const handleDelete = (id: string) => {
        onUpdate(entries.filter(e => e.id !== id));
        playSound('click');
    };

    // ===== Strava =====
    const handleConnect = () => {
        if (!stravaClientId) return;
        playSound('click');
        window.location.href = buildAuthUrl(stravaClientId);
    };

    const handleDisconnect = () => {
        clearTokens();
        setConnected(false);
        notify('success', 'Strava diputuskan. Data yang sudah tersinkron tetap ada.');
    };

    const handleSync = async () => {
        setSyncBusy(true);
        setMessage(null);
        const { entries: stravaEntries, error } = await fetchStravaEntries();
        setSyncBusy(false);

        if (error) {
            if (error.includes('berakhir')) setConnected(false);
            notify('error', error);
            return;
        }

        // Dedupe by stravaId — entri lama dipertahankan, yang baru ditambahkan
        const existingIds = new Set(entries.filter(e => e.stravaId).map(e => e.stravaId));
        const fresh = stravaEntries.filter(e => !existingIds.has(e.stravaId));
        if (fresh.length === 0) {
            notify('success', 'Sudah sinkron — tidak ada aktivitas baru.');
            return;
        }
        onUpdate([...fresh, ...entries]);
        notify('success', `${fresh.length} aktivitas baru dari Strava!`);
    };

    // ===== AI Insight =====
    const handleInsight = async () => {
        if (entries.length === 0) { notify('error', 'Belum ada data olahraga untuk dianalisis.'); return; }
        setInsightBusy(true);
        setInsight(null);

        const last30 = entries.slice(0, 30);
        const summary = last30.map(e =>
            `${e.date} | ${TYPE_META[e.type].label} | ${e.title} | ${e.durationMin} menit${e.distanceKm ? ` | ${e.distanceKm} km` : ''}${e.calories ? ` | ${e.calories} kal` : ''}`
        ).join('\n');

        const result = await getHealthInsight(summary);
        setInsightBusy(false);
        if (result) setInsight(result);
        else notify('error', 'AI gagal menganalisis — pastikan AI proxy jalan dan API key terisi.');
    };

    // ===== Weekly stats =====
    const weekStats = useMemo(() => {
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);
        const thisWeek = entries.filter(e => e.date >= weekAgo);
        return {
            count: thisWeek.length,
            minutes: thisWeek.reduce((s, e) => s + e.durationMin, 0),
            km: Math.round(thisWeek.reduce((s, e) => s + (e.distanceKm || 0), 0) * 10) / 10,
            calories: thisWeek.reduce((s, e) => s + (e.calories || 0), 0),
        };
    }, [entries]);

    const sorted = useMemo(() =>
        [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 50),
    [entries]);

    return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
            <header className="flex-none mb-5 flex items-end justify-between flex-wrap gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                            Health Tracker
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                        <HeartPulse className="text-rose-500" size={28} /> Health
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">Catat olahraga manual atau sinkron otomatis dari Strava.</p>
                </div>
                <button onClick={() => setShowForm(s => !s)} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md active:scale-95 transition-all">
                    {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? 'Batal' : 'Catat Manual'}
                </button>
            </header>

            {message && (
                <div className={`flex-none mb-4 p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                    message.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-900/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-900/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-400'
                }`}>
                    <AlertCircle size={14} className="flex-none mt-0.5" />
                    <span className="flex-1">{message.text}</span>
                    <button onClick={() => setMessage(null)} className="opacity-60 hover:opacity-100"><X size={14} /></button>
                </div>
            )}

            {/* Weekly stats */}
            <div className="flex-none grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
                    <p className="text-xl font-black text-indigo-500">{weekStats.count}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Sesi Minggu Ini</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
                    <p className="text-xl font-black text-emerald-500 flex items-center justify-center gap-1"><Timer size={16} /> {weekStats.minutes}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Menit Aktif</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
                    <p className="text-xl font-black text-sky-500 flex items-center justify-center gap-1"><MapPin size={16} /> {weekStats.km}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Kilometer</p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
                    <p className="text-xl font-black text-orange-500 flex items-center justify-center gap-1"><Flame size={16} /> {weekStats.calories}</p>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Kalori</p>
                </div>
            </div>

            {/* Manual form */}
            {showForm && (
                <div className="flex-none mb-5 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 shadow-sm animate-in fade-in slide-in-from-top-2 max-w-2xl">
                    <div className="grid grid-cols-2 gap-2 mb-2">
                        <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Judul — mis. Lari pagi GBK" className="col-span-2 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                        <select value={type} onChange={e => setType(e.target.value as HealthEntry['type'])} className="bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white outline-none">
                            {Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none" />
                        <input type="number" value={durationMin} onChange={e => setDurationMin(e.target.value)} placeholder="Durasi (menit) *" className="bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none" />
                        <input type="number" value={distanceKm} onChange={e => setDistanceKm(e.target.value)} placeholder="Jarak (km, opsional)" className="bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none" />
                    </div>
                    <button onClick={handleAdd} disabled={!title.trim() || !durationMin} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold active:scale-95 transition-all">Simpan Aktivitas</button>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Activity list */}
                <div className="lg:col-span-2 space-y-2">
                    {sorted.length === 0 ? (
                        <div className="p-10 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
                            <HeartPulse size={32} className="text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                            <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">Belum ada aktivitas</p>
                            <p className="text-xs text-slate-500">Catat manual atau hubungkan Strava di panel kanan.</p>
                        </div>
                    ) : sorted.map(entry => {
                        const meta = TYPE_META[entry.type];
                        return (
                            <div key={entry.id} className="group flex items-center gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                <div className={`flex-none w-10 h-10 rounded-xl flex items-center justify-center ${meta.cls}`}>{meta.icon}</div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{entry.title}</p>
                                    <p className="text-[10px] text-slate-500">
                                        {new Date(entry.date + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                                        {' • '}{entry.durationMin} mnt
                                        {entry.distanceKm ? ` • ${entry.distanceKm} km` : ''}
                                        {entry.calories ? ` • ${entry.calories} kal` : ''}
                                    </p>
                                </div>
                                {entry.source === 'strava' && (
                                    <span className="flex-none px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-500 text-[9px] font-bold uppercase">Strava</span>
                                )}
                                <button onClick={() => handleDelete(entry.id)} className="flex-none opacity-0 group-hover:opacity-100 p-1.5 text-rose-400 hover:text-rose-500 transition-opacity"><Trash2 size={14} /></button>
                            </div>
                        );
                    })}
                </div>

                {/* Right: Strava + AI */}
                <div className="space-y-4">
                    {/* Strava card */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1 flex items-center gap-2">
                            <span className="text-orange-500 font-black">S</span> Strava
                        </h3>
                        {!stravaConfigured ? (
                            <div className="text-[11px] text-slate-500 leading-relaxed">
                                <p className="mb-2">Belum dikonfigurasi. Cara mengaktifkan:</p>
                                <ol className="list-decimal ml-4 space-y-1">
                                    <li>Buat API app di <span className="font-mono text-indigo-500">strava.com/settings/api</span> (Authorization Callback Domain: <span className="font-mono">localhost</span>)</li>
                                    <li>Isi di <span className="font-mono">.env.local</span>:
                                        <pre className="mt-1 p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px]">STRAVA_CLIENT_ID=...{'\n'}STRAVA_CLIENT_SECRET=...</pre>
                                    </li>
                                    <li>Restart <span className="font-mono">npm run dev</span></li>
                                </ol>
                            </div>
                        ) : connected ? (
                            <div className="space-y-2">
                                <p className="text-[11px] text-emerald-500 font-semibold">
                                    ✓ Terhubung{getTokens()?.athleteName ? ` — ${getTokens()?.athleteName}` : ''}
                                </p>
                                <button onClick={handleSync} disabled={syncBusy} className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 active:scale-95 transition-all">
                                    {syncBusy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Sync Aktivitas
                                </button>
                                <button onClick={handleDisconnect} className="w-full py-2 text-[11px] font-semibold text-slate-500 hover:text-rose-500 flex items-center justify-center gap-1.5 transition-colors">
                                    <Unlink size={11} /> Putuskan koneksi
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <p className="text-[11px] text-slate-500">Hubungkan akun Strava untuk sinkron otomatis aktivitas dari HP kamu.</p>
                                <button onClick={handleConnect} className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 active:scale-95 transition-all">
                                    <Link2 size={14} /> Hubungkan Strava
                                </button>
                            </div>
                        )}
                    </div>

                    {/* AI Insight card */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1 flex items-center gap-2">
                            <Sparkles size={14} className="text-indigo-500" /> AI Insight
                        </h3>
                        <p className="text-[11px] text-slate-500 mb-3">Analisis pola olahraga 30 aktivitas terakhir oleh AI.</p>
                        <button onClick={handleInsight} disabled={insightBusy || entries.length === 0} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 active:scale-95 transition-all">
                            {insightBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Analisis Sekarang
                        </button>
                        {insight && (
                            <div className="mt-3 p-3 bg-indigo-50 dark:bg-indigo-900/15 border border-indigo-100 dark:border-indigo-500/25 rounded-xl">
                                <p className="text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">{insight}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Health;
