import React, { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppData } from '../types';
import { normalizeExternalData } from '../services/storage';
import { playSound } from '../services/sound';
import {
    isCloudConfigured, signUp, signIn, signOut, getSession, onAuthChange,
    pushBackup, pullBackup, getCloudMeta, setCloudMeta, CloudMeta,
    listFiles, uploadFile, getSignedUrl, deleteFile, CloudFile, STORAGE_QUOTA_BYTES,
} from '../services/cloud';
import {
    Cloud as CloudIcon, LogIn, LogOut, UserPlus, UploadCloud, DownloadCloud,
    FileText, Trash2, ExternalLink, Loader2, AlertTriangle, CheckCircle2,
    Upload, Info, HardDrive, X, Download,
} from 'lucide-react';

interface Props {
    data: AppData;
    onRestore: (restored: AppData) => void;
}

const fmtSize = (bytes: number): string =>
    bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;

const fmtTime = (iso?: string): string =>
    iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

const Cloud: React.FC<Props> = ({ data, onRestore }) => {
    const configured = isCloudConfigured();

    // Auth state
    const [session, setSession] = useState<Session | null>(null);
    const [authChecked, setAuthChecked] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
    const [authBusy, setAuthBusy] = useState(false);

    // Feedback
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Backup state
    const [meta, setMeta] = useState<CloudMeta>(getCloudMeta());
    const [pushBusy, setPushBusy] = useState(false);
    const [pullBusy, setPullBusy] = useState(false);
    const [confirmPull, setConfirmPull] = useState(false);

    // Files state
    const [files, setFiles] = useState<CloudFile[]>([]);
    const [filesBusy, setFilesBusy] = useState(false);
    const [uploadBusy, setUploadBusy] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (!configured) { setAuthChecked(true); return; }
        getSession().then(s => { setSession(s); setAuthChecked(true); });
        const unsubscribe = onAuthChange(s => setSession(s));
        return unsubscribe;
    }, [configured]);

    useEffect(() => {
        if (session) refreshFiles();
        else setFiles([]);
    }, [session?.user.id]);

    const notify = (type: 'success' | 'error', text: string) => {
        setMessage({ type, text });
        playSound(type === 'success' ? 'success' : 'click');
    };

    // ===== Auth handlers =====
    const handleAuth = async () => {
        if (!email.trim() || !password) return;
        setAuthBusy(true);
        setMessage(null);
        const action = authMode === 'login' ? signIn : signUp;
        const { error } = await action(email.trim(), password);
        setAuthBusy(false);
        if (error) notify('error', error);
        else {
            notify('success', authMode === 'login' ? 'Berhasil login!' : 'Akun dibuat & login!');
            setPassword('');
        }
    };

    const handleLogout = async () => {
        await signOut();
        setMessage(null);
        playSound('click');
    };

    // ===== Backup handlers =====
    const handlePush = async () => {
        setPushBusy(true);
        setMessage(null);
        const { updatedAt, error } = await pushBackup(data);
        setPushBusy(false);
        if (error) notify('error', error);
        else {
            setMeta(setCloudMeta({ lastPushAt: updatedAt || new Date().toISOString() }));
            notify('success', 'Backup berhasil dikirim ke cloud.');
        }
    };

    const handlePull = async () => {
        setConfirmPull(false);
        setPullBusy(true);
        setMessage(null);
        const result = await pullBackup();
        setPullBusy(false);

        if (result.error) { notify('error', result.error); return; }
        if (!result.data) { notify('error', 'Belum ada backup di cloud. Push dulu dari device ini.'); return; }

        const normalized = normalizeExternalData(result.data);
        if (!normalized) { notify('error', 'Backup di cloud rusak/format tidak valid — data lokal TIDAK diubah.'); return; }

        onRestore(normalized);
        setMeta(setCloudMeta({ lastPullAt: new Date().toISOString() }));
        notify('success', `Data dipulihkan dari backup cloud (${fmtTime(result.updatedAt)}).`);
    };

    const handleDownloadLocal = () => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `axist-backup-lokal-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        playSound('click');
    };

    // ===== File handlers =====
    const refreshFiles = async () => {
        setFilesBusy(true);
        const { files: list, error } = await listFiles();
        setFilesBusy(false);
        if (error) notify('error', error);
        else setFiles(list);
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) { notify('error', 'File terlalu besar (maks 10 MB).'); return; }

        setUploadBusy(true);
        setMessage(null);
        const { error } = await uploadFile(file);
        setUploadBusy(false);
        if (error) notify('error', error);
        else {
            notify('success', `"${file.name}" terupload.`);
            refreshFiles();
        }
    };

    const handleOpenFile = async (file: CloudFile) => {
        const url = await getSignedUrl(file.path);
        if (url) window.open(url, '_blank', 'noopener');
        else notify('error', 'Gagal membuat link file.');
    };

    const handleDeleteFile = async (file: CloudFile) => {
        if (!confirm(`Hapus "${file.name}" dari cloud?`)) return;
        const { error } = await deleteFile(file.path);
        if (error) notify('error', error);
        else {
            notify('success', 'File dihapus.');
            refreshFiles();
        }
    };

    const totalUsed = files.reduce((sum, f) => sum + f.size, 0);
    const usagePct = Math.min(100, (totalUsed / STORAGE_QUOTA_BYTES) * 100);

    // ===== RENDER =====
    return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
            <header className="flex-none mb-6">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                        Cloud Sync
                    </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                    <CloudIcon className="text-indigo-500" size={28} /> Cloud
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                    Backup data & simpan file di cloud (Supabase). Login opsional — app tetap berfungsi penuh tanpa akun.
                </p>
            </header>

            {/* Global message */}
            {message && (
                <div className={`flex-none mb-4 p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                    message.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-900/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-900/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-400'
                }`}>
                    {message.type === 'success' ? <CheckCircle2 size={14} className="flex-none mt-0.5" /> : <AlertTriangle size={14} className="flex-none mt-0.5" />}
                    <span className="flex-1">{message.text}</span>
                    <button onClick={() => setMessage(null)} className="opacity-60 hover:opacity-100"><X size={14} /></button>
                </div>
            )}

            {/* NOT CONFIGURED */}
            {!configured && (
                <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-500/30 shadow-sm">
                    <div className="flex items-start gap-3">
                        <Info size={20} className="text-amber-500 flex-none mt-0.5" />
                        <div className="text-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-2">Cloud belum dikonfigurasi</h3>
                            <p className="text-xs text-slate-500 leading-relaxed mb-3">
                                Fitur cloud butuh project Supabase (gratis). Langkah setup:
                            </p>
                            <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal ml-4">
                                <li>Buat project di <span className="font-mono text-indigo-500">supabase.com</span> (free tier)</li>
                                <li>Jalankan <span className="font-mono">supabase/schema.sql</span> di SQL Editor</li>
                                <li>Buat bucket Storage bernama <span className="font-mono">user-files</span> (private)</li>
                                <li>Salin Project URL & anon key ke <span className="font-mono">.env.local</span>:
                                    <pre className="mt-1 p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px]">VITE_SUPABASE_URL=https://xxx.supabase.co{'\n'}VITE_SUPABASE_ANON_KEY=eyJ...</pre>
                                </li>
                                <li>Restart <span className="font-mono">npm run dev</span></li>
                            </ol>
                        </div>
                    </div>
                </div>
            )}

            {configured && !authChecked && (
                <div className="flex items-center justify-center py-16">
                    <Loader2 size={24} className="animate-spin text-indigo-500" />
                </div>
            )}

            {/* AUTH CARD */}
            {configured && authChecked && !session && (
                <div className="max-w-md p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <h3 className="font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                        {authMode === 'login' ? <LogIn size={16} className="text-indigo-500" /> : <UserPlus size={16} className="text-indigo-500" />}
                        {authMode === 'login' ? 'Login Cloud' : 'Daftar Akun Cloud'}
                    </h3>
                    <p className="text-[11px] text-slate-500 mb-4">Hanya untuk backup & file cloud — data lokal tetap milikmu sepenuhnya.</p>

                    <div className="space-y-2">
                        <input
                            type="email" value={email} onChange={e => setEmail(e.target.value)}
                            placeholder="email@contoh.com"
                            className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        />
                        <input
                            type="password" value={password} onChange={e => setPassword(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleAuth(); }}
                            placeholder="Password (min. 6 karakter)"
                            className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        />
                        <button
                            onClick={handleAuth}
                            disabled={authBusy || !email.trim() || password.length < 6}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                        >
                            {authBusy ? <Loader2 size={16} className="animate-spin" /> : (authMode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />)}
                            {authMode === 'login' ? 'Login' : 'Daftar'}
                        </button>
                    </div>

                    <button
                        onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setMessage(null); }}
                        className="mt-3 text-[11px] font-semibold text-indigo-500 hover:underline"
                    >
                        {authMode === 'login' ? 'Belum punya akun? Daftar di sini' : 'Sudah punya akun? Login'}
                    </button>
                </div>
            )}

            {/* LOGGED IN */}
            {configured && session && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Left column: session + backup */}
                    <div className="space-y-4">
                        {/* Session badge */}
                        <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center flex-none">
                                    <CheckCircle2 size={16} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{session.user.email}</p>
                                    <p className="text-[10px] text-emerald-500 font-semibold">Terhubung ke cloud</p>
                                </div>
                            </div>
                            <button onClick={handleLogout} className="flex-none px-3 py-2 text-[11px] font-bold text-rose-500 hover:bg-rose-500/10 rounded-lg flex items-center gap-1.5 transition-colors">
                                <LogOut size={13} /> Logout
                            </button>
                        </div>

                        {/* Backup card */}
                        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                            <h3 className="font-bold text-slate-900 dark:text-white mb-1 text-sm">Backup Data</h3>
                            <p className="text-[11px] text-slate-500 mb-4">
                                Seluruh data app (task, jadwal, keuangan, playlist musik) dalam satu backup.
                            </p>

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <button
                                    onClick={handlePush} disabled={pushBusy}
                                    className="py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                                >
                                    {pushBusy ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />} Push ke Cloud
                                </button>
                                <button
                                    onClick={() => setConfirmPull(true)} disabled={pullBusy}
                                    className="py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 disabled:opacity-40 text-slate-900 dark:text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95"
                                >
                                    {pullBusy ? <Loader2 size={14} className="animate-spin" /> : <DownloadCloud size={14} />} Pull dari Cloud
                                </button>
                            </div>

                            <div className="text-[10px] text-slate-500 space-y-1 border-t border-slate-200 dark:border-slate-800 pt-3">
                                <div className="flex justify-between"><span>Terakhir push:</span><span className="font-mono">{fmtTime(meta.lastPushAt)}</span></div>
                                <div className="flex justify-between"><span>Terakhir pull:</span><span className="font-mono">{fmtTime(meta.lastPullAt)}</span></div>
                            </div>
                        </div>
                    </div>

                    {/* Right column: files */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                        <div className="flex items-center justify-between mb-1">
                            <h3 className="font-bold text-slate-900 dark:text-white text-sm">File Cloud</h3>
                            <button
                                onClick={() => fileInputRef.current?.click()} disabled={uploadBusy}
                                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all active:scale-95"
                            >
                                {uploadBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload
                            </button>
                            <input
                                ref={fileInputRef} type="file" onChange={handleUpload} className="hidden"
                                accept="application/pdf,image/*,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip"
                            />
                        </div>
                        <p className="text-[11px] text-slate-500 mb-3">PDF, gambar, dokumen — maks 10 MB per file.</p>

                        {/* Usage bar */}
                        <div className="mb-4">
                            <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                                <span className="flex items-center gap-1"><HardDrive size={11} /> {fmtSize(totalUsed)} terpakai</span>
                                <span>±1 GB (free tier)</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div className="bg-indigo-500 h-full rounded-full transition-all" style={{ width: `${Math.max(usagePct, 1)}%` }}></div>
                            </div>
                        </div>

                        {/* File list */}
                        <div className="flex-1 min-h-[120px]">
                            {filesBusy ? (
                                <div className="flex items-center justify-center py-8"><Loader2 size={18} className="animate-spin text-indigo-500" /></div>
                            ) : files.length === 0 ? (
                                <div className="text-center py-8">
                                    <FileText size={28} className="text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                    <p className="text-xs text-slate-500">Belum ada file. Upload yang pertama!</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                                    {files.map(file => (
                                        <div key={file.path} className="group flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40">
                                            <FileText size={16} className="text-indigo-500 flex-none" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{file.name}</p>
                                                <p className="text-[10px] text-slate-500">{fmtSize(file.size)} • {fmtTime(file.updatedAt)}</p>
                                            </div>
                                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => handleOpenFile(file)} title="Buka" className="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg"><ExternalLink size={13} /></button>
                                                <button onClick={() => handleDeleteFile(file)} title="Hapus" className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"><Trash2 size={13} /></button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* CONFIRM PULL MODAL */}
            {confirmPull && (
                <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setConfirmPull(false)}>
                    <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex items-start gap-3 mb-4">
                            <AlertTriangle size={20} className="text-amber-500 flex-none mt-0.5" />
                            <div>
                                <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Timpa data lokal?</h3>
                                <p className="text-xs text-slate-500 leading-relaxed">
                                    Pull akan <strong>mengganti seluruh data di device ini</strong> dengan backup dari cloud. Data lokal yang belum di-push akan hilang.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleDownloadLocal}
                            className="w-full mb-2 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                        >
                            <Download size={13} /> Download backup lokal dulu (aman)
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => setConfirmPull(false)} className="py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold">
                                Batal
                            </button>
                            <button onClick={handlePull} className="py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold">
                                Ya, Timpa
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Cloud;
